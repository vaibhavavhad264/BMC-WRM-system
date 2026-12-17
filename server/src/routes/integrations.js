import express from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import IntegrationLog from '../models/IntegrationLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getMumbaiWeather } from '../services/weatherService.js';
import { getEmailConfigStatus, sendEmail } from '../services/emailService.js';
import {
  getSmsConfigStatus,
  normalizeIndianPhone,
  sendSms,
  verifyTwilioAccountConfig,
} from '../services/smsService.js';
import { renderHtmlEmail } from '../services/notificationTemplates.js';
import { notifyRoleUsers } from '../services/notificationService.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

const testLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many integration test requests. Please wait a minute and try again.' },
});

// GET /api/admin/integrations — Safe status view (never exposes secrets/keys)
router.get('/', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const logs = await IntegrationLog.find().lean();
    const byProvider = Object.fromEntries(logs.map((l) => [l.provider, l]));
    const emailCfg = getEmailConfigStatus();
    const smsCfg = getSmsConfigStatus();

    res.json({
      database: {
        provider: 'MongoDB',
        connected: mongoose.connection.readyState === 1,
        host: mongoose.connection.host,
        name: mongoose.connection.name,
      },
      weather: {
        provider: 'Open-Meteo',
        enabled: process.env.WEATHER_ENABLED !== 'false',
        configured: true, // No API key required
        cacheMinutes: Number(process.env.WEATHER_CACHE_MINUTES || 15),
        timezone: process.env.WEATHER_TIMEZONE || 'Asia/Kolkata',
        lastSuccessAt: byProvider['open-meteo']?.lastSuccessAt || null,
        lastErrorAt: byProvider['open-meteo']?.lastErrorAt || null,
        recentErrors: byProvider['open-meteo']?.recentErrors || [],
      },
      email: {
        ...emailCfg,
        lastSuccessAt: byProvider.brevo?.lastSuccessAt || null,
        lastNotificationAt: byProvider.brevo?.lastNotificationAt || null,
        lastErrorAt: byProvider.brevo?.lastErrorAt || null,
        recentErrors: byProvider.brevo?.recentErrors || [],
      },
      sms: {
        ...smsCfg,
        lastSuccessAt: byProvider.twilio?.lastSuccessAt || null,
        lastNotificationAt: byProvider.twilio?.lastNotificationAt || null,
        lastErrorAt: byProvider.twilio?.lastErrorAt || null,
        smsAttemptedCount: byProvider.twilio?.smsAttemptedCount || 0,
        smsAcceptedCount: byProvider.twilio?.smsAcceptedCount || 0,
        smsEstimatedSegments: byProvider.twilio?.smsEstimatedSegments || 0,
        recentErrors: byProvider.twilio?.recentErrors || [],
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/integrations/verify-sms-config — Non-sending Twilio account check (0 SMS consumed)
router.post('/verify-sms-config', requireAuth, requireRole('admin'), testLimiter, async (_req, res, next) => {
  try {
    const result = await verifyTwilioAccountConfig();
    res.json({ result });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/integrations/test-weather
router.post('/test-weather', requireAuth, requireRole('admin'), testLimiter, async (_req, res, next) => {
  try {
    const result = await getMumbaiWeather({ forceRefresh: true });
    res.json({
      ok: Boolean(result.available),
      provider: 'Open-Meteo',
      lastUpdatedAt: result.lastUpdatedAt || null,
      temperature: result.current?.temperature ?? null,
      error: result.error || null,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/integrations/test-email
router.post('/test-email', requireAuth, requireRole('admin'), testLimiter, async (req, res, next) => {
  try {
    const toEmail = String(req.body.toEmail || req.user.email).trim();
    const lang = req.body.lang || req.user.preferredLanguage || 'en';
    const htmlContent = renderHtmlEmail({
      lang,
      recipientName: req.user.name,
      subject: 'Integration Test — Mumbai Water Resource Management System',
      heading: 'Brevo Email Service Verification',
      bodyText:
        'This is an administrator-triggered test email confirming that Brevo transactional email delivery is configured and operational.',
      actionUrl: '/admin',
    });

    const result = await sendEmail({
      toEmail,
      toName: req.user.name,
      subject: 'Integration Test — Mumbai Water Resource Management System',
      htmlContent,
    });

    await recordAudit({
      action: 'TEST_EMAIL_INTEGRATION',
      entityType: 'Integration',
      summary: `Admin tested Brevo email to ${toEmail} (${result.status})`,
      user: req.user,
    });

    res.json({ result });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/integrations/test-sms
router.post('/test-sms', requireAuth, requireRole('admin'), testLimiter, async (req, res, next) => {
  try {
    const rawPhone = req.body.toPhone || req.user.phone;
    const normalized = normalizeIndianPhone(rawPhone);
    if (!normalized) {
      return res.status(400).json({
        message: 'Please provide a valid Indian mobile number (+91XXXXXXXXXX or 10 digits).',
      });
    }

    const result = await sendSms({
      toPhone: normalized,
      body: 'Mumbai Water Resource Management: SMS notification test.',
      hasConsent: true, // Admin explicitly triggered test to target number
    });

    await recordAudit({
      action: 'TEST_SMS_INTEGRATION',
      entityType: 'Integration',
      summary: `Admin tested Twilio SMS (${result.status})`,
      user: req.user,
    });

    res.json({ result });
  } catch (err) {
    next(err);
  }
});

const ANNOUNCE_AUDIENCES = {
  officer: { roles: ['officer'], label: 'active officers' },
  citizen: { roles: ['citizen'], label: 'active citizens' },
  all: { roles: ['citizen', 'officer', 'admin'], label: 'all active users' },
};

// POST /api/admin/integrations/announce — Admin announcement to Officers, Citizens, or All Users
router.post('/announce', requireAuth, requireRole('admin'), testLimiter, async (req, res, next) => {
  try {
    const trimmedTitle = String(req.body.title || '').trim();
    const trimmedMessage = String(req.body.message || '').trim();
    const targetRole = String(req.body.targetRole || 'officer').trim().toLowerCase();

    if (!trimmedTitle || !trimmedMessage) {
      return res.status(400).json({ message: 'Announcement title and message are required.' });
    }

    const audience = ANNOUNCE_AUDIENCES[targetRole];
    if (!audience) {
      return res.status(400).json({ message: 'Invalid target audience. Allowed values: citizen, officer, all.' });
    }

    const recipientCount = await notifyRoleUsers(audience.roles, () => ({
      category: 'system',
      eventType: 'generic',
      data: { title: trimmedTitle, message: trimmedMessage },
      link: '/notifications',
    }));

    await recordAudit({
      action: 'ADMIN_ANNOUNCEMENT',
      entityType: 'Notification',
      summary: `Sent ${targetRole} announcement (${recipientCount} recipients): ${trimmedTitle}`,
      user: req.user,
    });
    res.json({
      message: `Announcement dispatched to ${audience.label} (${recipientCount} recipients).`,
      targetRole,
      recipientCount,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
