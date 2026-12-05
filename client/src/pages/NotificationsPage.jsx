import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCheck, Bell, Save, Mail, MessageSquare } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Input, Select } from '../components/ui';
import { formatDate } from '../utils/formatters';

export default function NotificationsPage() {
  const { user, updatePreferences } = useAuth();
  const { t } = useTranslation();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [catFilter, setCatFilter] = useState('');

  const [phone, setPhone] = useState(user?.phone || '');
  const [smsConsent, setSmsConsent] = useState(Boolean(user?.smsConsent));
  const [prefs, setPrefs] = useState({
    inApp: user?.notificationPreferences?.inApp ?? true,
    email: user?.notificationPreferences?.email ?? true,
    sms: user?.notificationPreferences?.sms ?? false,
    alerts: user?.notificationPreferences?.alerts ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const loadNotifications = useCallback(async () => {
    const res = await api.get('/notifications', {
      params: catFilter ? { category: catFilter } : {},
    });
    setNotifications(res.data.notifications || []);
    setUnreadCount(res.data.unreadCount || 0);
  }, [catFilter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (user) {
      setPhone(user.phone || '');
      setSmsConsent(Boolean(user.smsConsent));
      setPrefs({
        inApp: user.notificationPreferences?.inApp ?? true,
        email: user.notificationPreferences?.email ?? true,
        sms: user.notificationPreferences?.sms ?? false,
        alerts: user.notificationPreferences?.alerts ?? true,
      });
    }
  }, [user]);

  const markRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    await loadNotifications();
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    await loadNotifications();
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSaveMsg('');
    setSaveErr('');
    setSaving(true);
    try {
      await updatePreferences({
        phone,
        smsConsent,
        notificationPreferences: prefs,
      });
      setSaveMsg(t('notifications.prefsSaved'));
    } catch (err) {
      setSaveErr(err.response?.data?.message || 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title={t('notifications.title')}
      subtitle={t('notifications.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.notifications') }]}
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Notifications Feed */}
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader
            title={`${t('notifications.bellTitle')} (${unreadCount})`}
            action={
              <div className="flex items-center gap-2">
                <Select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="w-36"
                  aria-label="Filter notification category"
                >
                  <option value="">{t('common.all')}</option>
                  <option value="complaint">Complaints</option>
                  <option value="alert">Alerts</option>
                  <option value="quality">Quality</option>
                  <option value="system">System</option>
                </Select>
                {unreadCount > 0 && (
                  <Button size="sm" variant="secondary" onClick={markAllRead}>
                    <CheckCheck className="h-3.5 w-3.5" />
                    {t('notifications.markAllRead')}
                  </Button>
                )}
              </div>
            }
          />
          <CardBody className="space-y-3">
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <div
                  key={n._id}
                  className={`p-4 rounded-xl border text-xs space-y-2 ${
                    !n.readAt ? 'border-water-200 bg-water-50/40' : 'border-line bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-navy">{n.title}</div>
                      <div className="text-[11px] text-ink-muted mt-0.5">{formatDate(n.createdAt, true)}</div>
                    </div>
                    {!n.readAt && (
                      <Button size="sm" variant="ghost" onClick={() => markRead(n._id)}>
                        {t('notifications.markRead')}
                      </Button>
                    )}
                  </div>
                  <p className="text-sm text-ink leading-relaxed">{n.message}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-line">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" /> Email: {t(`notifications.channels.${n.channels?.email?.status || 'disabled'}`)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" /> SMS: {t(`notifications.channels.${n.channels?.sms?.status || 'disabled'}`)}
                      </span>
                    </div>
                    {n.link && (
                      <Link to={n.link} className="text-xs font-semibold text-water-600 hover:underline">
                        {t('common.details')} →
                      </Link>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <EmptyState icon={Bell} title={t('notifications.empty')} />
            )}
          </CardBody>
        </Card>

        {/* Preferences & Language */}
        <Card className="lg:col-span-5 min-w-0">
          <CardHeader title={t('notifications.prefsTitle')} />
          <CardBody>
            <form onSubmit={handleSavePrefs} className="space-y-4">
              {saveMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {saveMsg}
                </div>
              )}
              {saveErr && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{saveErr}</div>
              )}

              <div className="space-y-1.5">
                <div className="text-sm font-medium text-ink">{t('auth.preferredLang')}</div>
                <LanguageSwitcher />
              </div>

              <Input
                id="pref-phone"
                label={t('auth.mobileLabel')}
                hint={t('auth.mobileHint')}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+9198XXXXXXXX"
              />

              <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsConsent}
                  onChange={(e) => setSmsConsent(e.target.checked)}
                  className="mt-0.5 rounded border-line text-water-600"
                />
                <span>{t('auth.smsConsentLabel')}</span>
              </label>

              <div className="space-y-2.5 pt-2 border-t border-line text-sm">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.inApp}
                    onChange={(e) => setPrefs({ ...prefs, inApp: e.target.checked })}
                  />
                  <span>{t('notifications.inAppToggle')}</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.email}
                    onChange={(e) => setPrefs({ ...prefs, email: e.target.checked })}
                  />
                  <span>{t('notifications.emailToggle')}</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.sms}
                    disabled={!smsConsent || !phone.trim()}
                    onChange={(e) => setPrefs({ ...prefs, sms: e.target.checked })}
                  />
                  <span className={!smsConsent || !phone.trim() ? 'text-ink-muted' : ''}>
                    {t('notifications.smsToggle')}
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.alerts}
                    onChange={(e) => setPrefs({ ...prefs, alerts: e.target.checked })}
                  />
                  <span>{t('notifications.alertsToggle')}</span>
                </label>
              </div>

              <Button type="submit" variant="water" className="w-full" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? t('common.saving') : t('notifications.savePrefs')}
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </DashboardLayout>
  );
}
