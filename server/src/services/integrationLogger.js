import IntegrationLog from '../models/IntegrationLog.js';

function sanitizeError(errMsg) {
  let msg = String(errMsg || 'Unknown integration error');
  // Strip any accidental bearer tokens or Basic auth strings
  msg = msg.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
  msg = msg.replace(/Basic\s+[A-Za-z0-9+/=]+/gi, 'Basic [REDACTED]');
  msg = msg.replace(/xkeysib-[A-Za-z0-9-]+/gi, '[REDACTED_KEY]');
  return msg.slice(0, 300);
}

export async function logIntegrationSuccess(provider, { isNotification = false } = {}) {
  try {
    const now = new Date();
    const update = { lastSuccessAt: now };
    if (isNotification) update.lastNotificationAt = now;
    await IntegrationLog.findOneAndUpdate(
      { provider },
      { $set: update },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error('Integration success log failed:', err.message);
  }
}

export async function logIntegrationError(provider, errorMessage) {
  try {
    const clean = sanitizeError(errorMessage);
    const now = new Date();
    await IntegrationLog.findOneAndUpdate(
      { provider },
      {
        $set: { lastErrorAt: now },
        $push: {
          recentErrors: {
            $each: [{ message: clean, occurredAt: now }],
            $slice: -10,
          },
        },
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error('Integration error log failed:', err.message);
  }
}
