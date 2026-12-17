import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CloudRain, Mail, MessageSquare, Database, Send, RefreshCw, Megaphone } from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import { Badge, Button, Card, CardBody, CardHeader, Input, Select, Textarea } from '../components/ui';
import { formatDate } from '../utils/formatters';

export default function IntegrationsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  const [testEmail, setTestEmail] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [testFeedback, setTestFeedback] = useState(null);

  const [announceTarget, setAnnounceTarget] = useState('citizen');
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceBody, setAnnounceBody] = useState('');
  const [announceMsg, setAnnounceMsg] = useState('');
  const [announceErr, setAnnounceErr] = useState('');
  const [sendingAnnounce, setSendingAnnounce] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/integrations');
      setStatus(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const runWeatherTest = async () => {
    setTestFeedback(null);
    const res = await api.post('/admin/integrations/test-weather');
    setTestFeedback({
      ok: res.data.ok,
      text: res.data.ok
        ? `Open-Meteo connected (${res.data.temperature}°C in Mumbai).`
        : `Weather check failed: ${res.data.error}`,
    });
    await loadStatus();
  };

  const runEmailTest = async (e) => {
    e.preventDefault();
    setTestFeedback(null);
    try {
      const res = await api.post('/admin/integrations/test-email', { toEmail: testEmail });
      const r = res.data.result;
      setTestFeedback({
        ok: r.status === 'accepted',
        text: `Brevo Email result: ${r.status}${r.error ? ` — ${r.error}` : ''}`,
      });
      await loadStatus();
    } catch (err) {
      setTestFeedback({ ok: false, text: err.response?.data?.message || 'Test email failed.' });
    }
  };

  const runSmsTest = async (e) => {
    e.preventDefault();
    setTestFeedback(null);
    try {
      const res = await api.post('/admin/integrations/test-sms', { toPhone: testPhone });
      const r = res.data.result;
      setTestFeedback({
        ok: r.status === 'accepted' || r.status === 'delivered',
        text: `Twilio SMS result: ${r.status}${r.error ? ` — ${r.error}` : ''}`,
      });
      await loadStatus();
    } catch (err) {
      setTestFeedback({ ok: false, text: err.response?.data?.message || 'Test SMS failed.' });
    }
  };

  const sendAnnouncement = async (e) => {
    e.preventDefault();
    setAnnounceMsg('');
    setAnnounceErr('');
    setSendingAnnounce(true);
    try {
      const res = await api.post('/admin/integrations/announce', {
        targetRole: announceTarget,
        title: announceTitle,
        message: announceBody,
      });
      setAnnounceTitle('');
      setAnnounceBody('');
      setAnnounceMsg(res.data.message);
    } catch (err) {
      setAnnounceErr(err.response?.data?.message || 'Failed to send announcement.');
    } finally {
      setSendingAnnounce(false);
    }
  };

  const announceSubmitLabel =
    announceTarget === 'citizen'
      ? t('integrations.announceBtnCitizen')
      : announceTarget === 'all'
      ? t('integrations.announceBtnAll')
      : t('integrations.announceBtn');

  return (
    <DashboardLayout
      title={t('integrations.title')}
      subtitle={t('integrations.subtitle')}
      breadcrumbs={[
        { label: t('nav.dashboard'), to: '/dashboard' },
        { label: t('nav.admin'), to: '/admin' },
        { label: t('nav.integrations') },
      ]}
      actions={
        <Button size="sm" variant="secondary" onClick={loadStatus}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t('common.refresh')}
        </Button>
      }
    >
      {testFeedback && (
        <div
          className={`p-3.5 rounded-card border text-xs ${
            testFeedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {testFeedback.text}
        </div>
      )}

      {!loading && status && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Weather Service */}
          <Card>
            <CardHeader
              title="Open-Meteo Weather & Rainfall"
              subtitle={`Cache: ${status.weather.cacheMinutes} mins · ${status.weather.timezone}`}
              action={<Badge tone={status.weather.enabled ? 'normal' : 'muted'}>{status.weather.enabled ? t('integrations.enabled') : t('integrations.disabled')}</Badge>}
            />
            <CardBody className="space-y-3 text-xs">
              <div className="flex items-center gap-2 text-ink-muted">
                <CloudRain className="h-4 w-4 text-water-600" />
                <span>{t('integrations.lastSuccess')}: {status.weather.lastSuccessAt ? formatDate(status.weather.lastSuccessAt, true) : '—'}</span>
              </div>
              <Button size="sm" variant="water" onClick={runWeatherTest}>
                {t('integrations.testWeather')}
              </Button>
            </CardBody>
          </Card>

          {/* Database Connectivity */}
          <Card>
            <CardHeader
              title="MongoDB Database"
              subtitle={`${status.database.host} / ${status.database.name}`}
              action={<Badge tone={status.database.connected ? 'normal' : 'critical'}>{status.database.connected ? t('integrations.connected') : 'Disconnected'}</Badge>}
            />
            <CardBody className="text-xs text-ink-muted flex items-center gap-2">
              <Database className="h-4 w-4 text-navy" />
              <span>Persisting users, reservoirs, ward records, quality logs, complaints, and notifications.</span>
            </CardBody>
          </Card>

          {/* Brevo Email Service */}
          <Card>
            <CardHeader
              title="Brevo Transactional Email"
              subtitle={status.email.fromName}
              action={
                <div className="flex items-center gap-1.5">
                  <Badge tone={status.email.enabled ? 'info' : 'muted'}>
                    {status.email.enabled ? t('integrations.enabled') : t('integrations.disabled')}
                  </Badge>
                  <Badge tone={status.email.configured ? 'normal' : 'warning'}>
                    {status.email.configured ? t('integrations.configured') : t('integrations.notConfigured')}
                  </Badge>
                </div>
              }
            />
            <CardBody className="space-y-3 text-xs">
              {status.email.keyFormatWarning && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  {status.email.keyFormatWarning}
                </div>
              )}
              <div className="text-ink-muted flex items-center gap-2">
                <Mail className="h-4 w-4 text-water-600" />
                <span>{t('integrations.lastNotif')}: {status.email.lastNotificationAt ? formatDate(status.email.lastNotificationAt, true) : '—'}</span>
              </div>
              <form onSubmit={runEmailTest} className="flex gap-2">
                <Input
                  type="email"
                  placeholder="recipient@example.com"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" size="sm" variant="secondary">
                  <Send className="h-3.5 w-3.5" />
                  {t('integrations.testEmail')}
                </Button>
              </form>
              <div className="pt-2 border-t border-line">
                <div className="font-semibold text-ink mb-1">{t('integrations.recentErrors')}</div>
                {status.email.recentErrors?.length ? (
                  status.email.recentErrors.slice(-2).map((e, i) => (
                    <div key={i} className="text-red-700">{e.message}</div>
                  ))
                ) : (
                  <div className="text-ink-muted">{t('integrations.noErrors')}</div>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Twilio SMS Service */}
          <Card>
            <CardHeader
              title="Twilio SMS Messaging"
              subtitle="Trial / verified Indian numbers (+91) with user consent"
              action={
                <div className="flex items-center gap-1.5">
                  <Badge tone={status.sms.enabled ? 'info' : 'muted'}>
                    {status.sms.enabled ? t('integrations.enabled') : t('integrations.disabled')}
                  </Badge>
                  <Badge tone={status.sms.configured ? 'normal' : 'warning'}>
                    {status.sms.configured ? t('integrations.configured') : t('integrations.notConfigured')}
                  </Badge>
                </div>
              }
            />
            <CardBody className="space-y-3 text-xs">
              {status.sms.trialTemplateId && (
                <div className="p-2.5 rounded-lg bg-water-50 border border-water-200 text-navy">
                  <strong>Twilio Trial Template Active ({status.sms.trialTemplateId}):</strong> Twilio Trial accounts
                  replace custom SMS bodies with Twilio’s predefined template text. Upgrading your Twilio account and
                  clearing <code>TWILIO_TRIAL_TEMPLATE_ID</code> enables custom English/Hindi/Marathi complaint &amp; alert SMS.
                </div>
              )}
              <div className="text-ink-muted flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-teal-600" />
                <span>{t('integrations.lastNotif')}: {status.sms.lastNotificationAt ? formatDate(status.sms.lastNotificationAt, true) : '—'}</span>
              </div>
              <form onSubmit={runSmsTest} className="flex flex-wrap gap-2">
                <Input
                  placeholder="+9198XXXXXXXX"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  className="flex-1 min-w-[160px]"
                />
                <Button type="submit" size="sm" variant="secondary">
                  <Send className="h-3.5 w-3.5" />
                  {t('integrations.testSms')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const r = await api.post('/admin/integrations/verify-sms-config');
                    setTestFeedback({
                      ok: r.data.result.ok,
                      text: r.data.result.ok
                        ? `Twilio account active (${r.data.result.accountType}, 0 SMS used).`
                        : `Twilio check: ${r.data.result.message}`,
                    });
                  }}
                >
                  {t('integrations.verifySmsConfig')}
                </Button>
              </form>
              <div className="text-[11px] text-ink-muted">
                {t('integrations.smsStats', {
                  attempted: status.sms.smsAttemptedCount ?? 0,
                  accepted: status.sms.smsAcceptedCount ?? 0,
                  segments: status.sms.smsEstimatedSegments ?? 0,
                })}
              </div>
              <div className="pt-2 border-t border-line">
                <div className="font-semibold text-ink mb-1">{t('integrations.recentErrors')}</div>
                {status.sms.recentErrors?.length ? (
                  status.sms.recentErrors.slice(-2).map((e, i) => (
                    <div key={i} className="text-red-700">{e.message}</div>
                  ))
                ) : (
                  <div className="text-ink-muted">{t('integrations.noErrors')}</div>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Announcement Broadcast */}
          <Card className="md:col-span-2">
            <CardHeader title={t('integrations.announceTitle')} />
            <CardBody>
              {announceMsg && (
                <div className="mb-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {announceMsg}
                </div>
              )}
              {announceErr && (
                <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {announceErr}
                </div>
              )}
              <form onSubmit={sendAnnouncement} className="space-y-3 max-w-2xl">
                <Select
                  id="announce-target"
                  label={t('integrations.announceTarget')}
                  value={announceTarget}
                  onChange={(e) => setAnnounceTarget(e.target.value)}
                >
                  <option value="citizen">{t('integrations.audienceCitizen')}</option>
                  <option value="officer">{t('integrations.audienceOfficer')}</option>
                  <option value="all">{t('integrations.audienceAll')}</option>
                </Select>
                <Input
                  id="announce-title"
                  label={t('integrations.announceSubjectLabel')}
                  required
                  value={announceTitle}
                  onChange={(e) => setAnnounceTitle(e.target.value)}
                />
                <Textarea
                  id="announce-body"
                  label={t('integrations.announceMessageLabel')}
                  required
                  value={announceBody}
                  onChange={(e) => setAnnounceBody(e.target.value)}
                />
                <Button type="submit" variant="primary" size="sm" disabled={sendingAnnounce}>
                  <Megaphone className="h-4 w-4" />
                  {announceSubmitLabel}
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
