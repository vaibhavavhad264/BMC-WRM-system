import express from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';
import { normalizeIndianPhone } from '../services/smsService.js';
import { dispatchNotification } from '../services/notificationService.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

// POST /api/auth/register — Citizen self-registration only
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { name, email, password, phone, smsConsent, preferredLanguage } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    let normalizedPhone = '';
    if (phone && String(phone).trim()) {
      normalizedPhone = normalizeIndianPhone(phone);
      if (!normalizedPhone) {
        return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number (+91).' });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const lang = ['en', 'hi', 'mr'].includes(preferredLanguage) ? preferredLanguage : 'en';

    // Strictly enforce citizen role regardless of request body
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role: 'citizen',
      phone: normalizedPhone,
      smsConsent: Boolean(smsConsent && normalizedPhone),
      preferredLanguage: lang,
      notificationPreferences: {
        inApp: true,
        email: true,
        sms: Boolean(smsConsent && normalizedPhone),
        alerts: true,
      },
    });

    await recordAudit({
      action: 'REGISTER_CITIZEN',
      entityType: 'User',
      entityId: user._id,
      summary: `Citizen registered: ${user.email}`,
      user,
    });

    dispatchNotification({
      recipient: user,
      category: 'system',
      eventType: 'welcome',
      eventKey: `welcome:${user._id}`,
      link: '/dashboard',
    });

    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }
    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!user.active) {
      return res.status(403).json({ message: 'This account has been deactivated by an administrator.' });
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    const token = signToken(user);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

// PUT /api/auth/preferences — Update user language, mobile number, SMS consent & notification preferences
router.put('/preferences', requireAuth, async (req, res, next) => {
  try {
    const { preferredLanguage, phone, smsConsent, notificationPreferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (preferredLanguage && ['en', 'hi', 'mr'].includes(preferredLanguage)) {
      user.preferredLanguage = preferredLanguage;
    }
    if (phone !== undefined) {
      const trimmed = String(phone).trim();
      if (!trimmed) {
        user.phone = '';
        user.smsConsent = false;
      } else {
        const normalized = normalizeIndianPhone(trimmed);
        if (!normalized) {
          return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number (+91).' });
        }
        user.phone = normalized;
      }
    }
    if (smsConsent !== undefined) {
      user.smsConsent = Boolean(smsConsent && user.phone);
    }
    if (notificationPreferences && typeof notificationPreferences === 'object') {
      user.notificationPreferences = {
        inApp: notificationPreferences.inApp ?? user.notificationPreferences?.inApp ?? true,
        email: notificationPreferences.email ?? user.notificationPreferences?.email ?? true,
        sms: Boolean((notificationPreferences.sms ?? user.notificationPreferences?.sms) && user.smsConsent && user.phone),
        alerts: notificationPreferences.alerts ?? user.notificationPreferences?.alerts ?? true,
      };
    }

    await user.save();
    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

export default router;
