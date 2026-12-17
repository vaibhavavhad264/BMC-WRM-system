import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { buildNotificationCopy, renderHtmlEmail } from './notificationTemplates.js';
import { sendEmail, getEmailConfigStatus } from './emailService.js';
import { sendSms, getSmsConfigStatus } from './smsService.js';

/**
 * Dispatch unified notification (In-App + Brevo Email + Twilio SMS)
 * Never throws so core business flows (complaints, source readings) never break if email/SMS fails.
 */
export async function dispatchNotification({
  recipient,
  category = 'system',
  eventType = 'generic',
  eventKey = '',
  data = {},
  link = '/notifications',
}) {
  try {
    const user = typeof recipient === 'string' ? await User.findById(recipient) : recipient;
    if (!user || !user.active) return null;

    // Duplicate prevention
    if (eventKey) {
      const existing = await Notification.findOne({ recipientId: user._id, eventKey }).lean();
      if (existing) return existing;
    }

    const lang = user.preferredLanguage || 'en';
    const copy = buildNotificationCopy(eventType, data, lang);
    const prefs = user.notificationPreferences || { inApp: true, email: true, sms: false, alerts: true };

    if (category === 'alert' && prefs.alerts === false) {
      return null;
    }

    const emailCfg = getEmailConfigStatus();
    const smsCfg = getSmsConfigStatus();

    const notif = await Notification.create({
      recipientId: user._id,
      category,
      eventKey,
      title: copy.title,
      message: copy.message,
      language: lang,
      link,
      channels: {
        inApp: { status: prefs.inApp === false ? 'disabled' : 'delivered' },
        email: {
          status: !emailCfg.enabled ? 'disabled' : !emailCfg.configured ? 'not_configured' : prefs.email ? 'pending' : 'disabled',
        },
        sms: {
          status: !smsCfg.enabled
            ? 'disabled'
            : !smsCfg.configured
            ? 'not_configured'
            : prefs.sms && user.smsConsent && user.phone
            ? 'pending'
            : 'disabled',
        },
      },
    });

    // Fire external email/SMS asynchronously without blocking API response
    setImmediate(async () => {
      const updates = {};
      if (prefs.email && emailCfg.enabled && emailCfg.configured) {
        const htmlContent = renderHtmlEmail({
          lang,
          recipientName: user.name,
          subject: copy.title,
          heading: copy.title,
          bodyText: copy.message,
          refCode: data.complaintCode,
          status: data.status,
          wardCode: data.wardCode,
          actionUrl: link,
        });
        const emailRes = await sendEmail({
          toEmail: user.email,
          toName: user.name,
          subject: copy.title,
          htmlContent,
        });
        updates['channels.email'] = {
          status: emailRes.status,
          providerId: emailRes.providerId || '',
          error: emailRes.error || '',
          attempts: emailRes.attempts || 1,
          lastAttemptAt: new Date(),
        };
      }

      if (prefs.sms && user.smsConsent && user.phone && smsCfg.enabled && smsCfg.configured) {
        const smsRes = await sendSms({
          toPhone: user.phone,
          body: copy.sms,
          hasConsent: Boolean(user.smsConsent),
        });
        updates['channels.sms'] = {
          status: smsRes.status,
          providerId: smsRes.providerId || '',
          error: smsRes.error || '',
          attempts: smsRes.attempts || 1,
          lastAttemptAt: new Date(),
        };
      }

      if (Object.keys(updates).length > 0) {
        await Notification.updateOne({ _id: notif._id }, { $set: updates }).catch(() => {});
      }
    });

    return notif;
  } catch (err) {
    console.error('Notification dispatch failed safely:', err.message);
    return null;
  }
}

export async function notifyRoleUsers(roles, payloadBuilder) {
  try {
    const users = await User.find({ role: { $in: roles }, active: true });
    const results = await Promise.all(
      users.map((u) => dispatchNotification({ recipient: u, ...payloadBuilder(u) }))
    );
    return results.filter(Boolean).length;
  } catch (err) {
    console.error('Role notification broadcast error:', err.message);
    return 0;
  }
}
