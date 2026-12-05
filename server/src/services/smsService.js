import IntegrationLog from '../models/IntegrationLog.js';
import { logIntegrationError, logIntegrationSuccess } from './integrationLogger.js';

export function normalizeIndianPhone(raw) {
  if (!raw) return '';
  const digits = String(raw).replace(/[^\d+]/g, '');
  if (/^\+91[6-9]\d{9}$/.test(digits)) return digits;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  return '';
}

export function calculateSmsSegments(text = '') {
  const str = String(text);
  // Any character outside basic GSM-7 triggers UCS-2 encoding (70 chars single segment, 67 concat)
  const isUnicode = /[^\u0000-\u007F]/.test(str);
  if (isUnicode) {
    return str.length <= 70 ? 1 : Math.ceil(str.length / 67);
  }
  return str.length <= 160 ? 1 : Math.ceil(str.length / 153);
}

export function getSmsConfigStatus() {
  const enabled = process.env.SMS_ENABLED === 'true';
  const hasSid = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_ACCOUNT_SID.trim());
  const hasToken = Boolean(process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_AUTH_TOKEN.trim());
  const fromVal = (process.env.TWILIO_PHONE_NUMBER || '').trim();
  const hasFrom = Boolean(fromVal);
  const isWhatsApp = fromVal.startsWith('whatsapp:');
  const trialTemplateId = isWhatsApp ? '' : (process.env.TWILIO_TRIAL_TEMPLATE_ID || '').trim();
  const dailyCap = Number(process.env.SMS_DAILY_CAP || 20);
  return {
    provider: isWhatsApp ? 'Twilio WhatsApp Sandbox' : 'Twilio',
    enabled,
    configured: hasSid && hasToken && hasFrom,
    hasFromNumber: hasFrom,
    isWhatsApp,
    trialTemplateId,
    dailyCap,
  };
}

/**
 * Non-message-sending Twilio account configuration verification (consumes 0 SMS credits).
 */
export async function verifyTwilioAccountConfig() {
  const cfg = getSmsConfigStatus();
  if (!cfg.configured) {
    return { ok: false, configured: false, message: 'Twilio credentials are not configured.' };
  }
  const sid = process.env.TWILIO_ACCOUNT_SID.trim();
  const token = process.env.TWILIO_AUTH_TOKEN.trim();
  const authHeader = `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}.json`, {
      method: 'GET',
      headers: { Authorization: authHeader },
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return {
        ok: true,
        configured: true,
        accountStatus: data.status || 'active',
        accountType: data.type || 'Trial',
      };
    }
    const errMsg = data.message || `Twilio account check HTTP ${res.status}`;
    await logIntegrationError('twilio', errMsg);
    return { ok: false, configured: true, message: errMsg };
  } catch (err) {
    const errMsg = err.message || 'Network timeout verifying Twilio account';
    await logIntegrationError('twilio', errMsg);
    return { ok: false, configured: true, message: errMsg };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendSms({ toPhone, body, hasConsent = false }) {
  const cfg = getSmsConfigStatus();
  if (!cfg.enabled) {
    return { status: 'disabled', error: 'SMS_ENABLED is false.' };
  }
  if (!cfg.configured) {
    return { status: 'not_configured', error: 'Twilio credentials are not configured.' };
  }
  if (!hasConsent) {
    return { status: 'disabled', error: 'User has not granted SMS consent.' };
  }
  const normalized = normalizeIndianPhone(toPhone);
  if (!normalized) {
    return { status: 'failed', error: 'Valid Indian mobile number (+91XXXXXXXXXX) required.' };
  }

  // Enforce daily SMS safeguard cap to protect limited SMS quota
  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const logDoc = await IntegrationLog.findOne({ provider: 'twilio' }).lean();
  const usedToday = logDoc?.smsDailyDate === todayKey ? logDoc.smsDailyCount || 0 : 0;
  if (usedToday >= cfg.dailyCap) {
    return {
      status: 'failed',
      error: `Daily SMS safeguard cap (${cfg.dailyCap}/day) reached to protect quota.`,
    };
  }

  const sid = process.env.TWILIO_ACCOUNT_SID.trim();
  const token = process.env.TWILIO_AUTH_TOKEN.trim();
  const from = process.env.TWILIO_PHONE_NUMBER.trim();
  const isWhatsApp = from.startsWith('whatsapp:');
  const trimmedBody = String(body).slice(0, 300);
  const trialTemplateId = (process.env.TWILIO_TRIAL_TEMPLATE_ID || '').trim();
  // WhatsApp Sandbox (24h user-initiated session after QR join) supports full custom text
  const effectiveBody = !isWhatsApp && trialTemplateId ? trialTemplateId : trimmedBody;
  const segments = calculateSmsSegments(effectiveBody);

  const isSameDay = logDoc?.smsDailyDate === todayKey;
  await IntegrationLog.findOneAndUpdate(
    { provider: 'twilio' },
    isSameDay
      ? { $inc: { smsAttemptedCount: 1, smsDailyCount: 1 } }
      : { $inc: { smsAttemptedCount: 1 }, $set: { smsDailyDate: todayKey, smsDailyCount: 1 } },
    { upsert: true }
  );

  const authHeader = `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`;

  const formBody = new URLSearchParams({
    To: isWhatsApp ? `whatsapp:${normalized}` : normalized,
    From: from,
    Body: effectiveBody,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.sid) {
      await logIntegrationSuccess('twilio', { isNotification: true });
      await IntegrationLog.updateOne(
        { provider: 'twilio' },
        { $inc: { smsAcceptedCount: 1, smsEstimatedSegments: segments } }
      );
      const deliveryState = data.status === 'delivered' ? 'delivered' : 'accepted';
      return { status: deliveryState, providerId: data.sid, segments, attempts: 1 };
    }
    let errMsg = data.message || `Twilio HTTP ${res.status}`;
    if (/predefined SMS templates/i.test(errMsg)) {
      errMsg = `${errMsg} (Set TWILIO_TRIAL_TEMPLATE_ID=sms_account_alerts in server/.env for Trial template testing, or upgrade your Twilio account for custom SMS text.)`;
    }
    await logIntegrationError('twilio', errMsg);
    return { status: 'failed', error: errMsg, attempts: 1 };
  } catch (err) {
    const errMsg = err.message || 'Network timeout calling Twilio API';
    await logIntegrationError('twilio', errMsg);
    return { status: 'failed', error: errMsg, attempts: 1 };
  } finally {
    clearTimeout(timer);
  }
}
