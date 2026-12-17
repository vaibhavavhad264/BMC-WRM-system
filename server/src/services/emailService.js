import nodemailer from 'nodemailer';
import { logIntegrationError, logIntegrationSuccess } from './integrationLogger.js';

export function getEmailConfigStatus() {
  const enabled = process.env.EMAIL_ENABLED === 'true';
  const key = (process.env.BREVO_API_KEY || '').trim();
  const smtpPass = (process.env.EMAIL_SMTP_PASS || '').trim() || (key.startsWith('xsmtpsib-') ? key : '');
  const smtpUser = (process.env.EMAIL_SMTP_USER || process.env.EMAIL_FROM_ADDRESS || '').trim();
  const hasSender = Boolean(process.env.EMAIL_FROM_ADDRESS && process.env.EMAIL_FROM_ADDRESS.trim());

  const mode = key.startsWith('xkeysib-') ? 'rest-api' : smtpPass ? 'smtp' : 'unconfigured';
  const configured = hasSender && (mode === 'rest-api' || (mode === 'smtp' && Boolean(smtpUser)));

  return {
    provider: mode === 'smtp' ? 'Brevo SMTP' : 'Brevo',
    mode,
    enabled,
    configured,
    keyFormatWarning: '',
    fromName: process.env.EMAIL_FROM_NAME || 'Mumbai Water Resource Management',
    hasSenderAddress: hasSender,
  };
}

export async function sendEmail({ toEmail, toName, subject, htmlContent }) {
  const cfg = getEmailConfigStatus();
  if (!cfg.enabled) {
    return { status: 'disabled', error: 'EMAIL_ENABLED is false.' };
  }
  if (!cfg.configured) {
    return { status: 'not_configured', error: 'Brevo credentials or sender email address are not configured.' };
  }
  if (!toEmail) {
    return { status: 'failed', error: 'Recipient email address missing.' };
  }

  const fromEmail = process.env.EMAIL_FROM_ADDRESS.trim();

  // Mode 1: Brevo SMTP Relay (xsmtpsib-...)
  if (cfg.mode === 'smtp') {
    const smtpPass = (process.env.EMAIL_SMTP_PASS || process.env.BREVO_API_KEY || '').trim();
    const smtpUser = (process.env.EMAIL_SMTP_USER || fromEmail).trim();
    const host = process.env.EMAIL_SMTP_HOST || 'smtp-relay.brevo.com';
    const port = Number(process.env.EMAIL_SMTP_PORT || 587);

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    try {
      const info = await transporter.sendMail({
        from: `"${cfg.fromName}" <${fromEmail}>`,
        to: toName ? `"${toName}" <${toEmail}>` : toEmail,
        subject,
        html: htmlContent,
      });
      await logIntegrationSuccess('brevo', { isNotification: true });
      return {
        status: 'accepted',
        providerId: info.messageId || '',
        attempts: 1,
      };
    } catch (err) {
      let msg = err.message || 'Brevo SMTP error';
      if (/535|Authentication failed/i.test(msg)) {
        msg = 'Brevo SMTP auth failed (535): set EMAIL_SMTP_USER to your Brevo SMTP Login (...@smtp-brevo.com) in server/.env, or use a Brevo v3 REST API key (xkeysib-...).';
      } else if (/525|Unauthorized IP/i.test(msg)) {
        msg = 'Brevo blocked this computer’s IP address (525 Unauthorized IP). Open https://app.brevo.com/security/authorised_ips and either authorize your current IP or disable IP restriction.';
      }
      await logIntegrationError('brevo', msg);
      return { status: 'failed', error: msg, attempts: 1 };
    }
  }

  // Mode 2: Brevo Transactional REST API v3 (xkeysib-...)
  let lastError = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'api-key': process.env.BREVO_API_KEY.trim(),
        },
        body: JSON.stringify({
          sender: { name: cfg.fromName, email: fromEmail },
          to: [{ email: toEmail, name: toName || toEmail }],
          subject,
          htmlContent,
        }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await logIntegrationSuccess('brevo', { isNotification: true });
        return { status: 'accepted', providerId: data.messageId || '', attempts: attempt };
      }
      lastError = data.message || `Brevo HTTP ${res.status}`;
      if (res.status < 500) break;
    } catch (err) {
      lastError = err.message || 'Network timeout calling Brevo API';
    } finally {
      clearTimeout(timer);
    }
  }

  await logIntegrationError('brevo', lastError);
  return { status: 'failed', error: lastError, attempts: 2 };
}
