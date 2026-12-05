import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/formatters';

export default function NotificationBell() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const ref = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      setItems((res.data.notifications || []).slice(0, 6));
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 60000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const markRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    await loadNotifications();
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    await loadNotifications();
  };

  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadNotifications();
        }}
        className="relative p-2 rounded-control border border-line text-ink-muted hover:text-ink hover:bg-slate-50 transition-colors"
        aria-label={t('nav.notifications')}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-status-critical text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-line rounded-card shadow-elevated z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <span className="text-sm font-bold text-navy">{t('notifications.bellTitle')}</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-water-600 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {items.length > 0 ? (
              items.map((n) => (
                <div
                  key={n._id}
                  onClick={() => !n.readAt && markRead(n._id)}
                  className={`p-3.5 text-xs space-y-1 cursor-pointer hover:bg-slate-50 ${
                    !n.readAt ? 'bg-water-50/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-ink">{n.title}</span>
                    {!n.readAt && <span className="h-2 w-2 rounded-full bg-water-600 shrink-0 mt-1" />}
                  </div>
                  <p className="text-ink-muted leading-relaxed">{n.message}</p>
                  <div className="flex items-center justify-between text-[11px] text-ink-subtle pt-0.5">
                    <span>{formatDate(n.createdAt, true)}</span>
                    {n.link && (
                      <Link
                        to={n.link}
                        onClick={() => setOpen(false)}
                        className="text-water-600 font-medium hover:underline"
                      >
                        {t('common.details')} →
                      </Link>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-xs text-ink-muted">{t('notifications.empty')}</div>
            )}
          </div>

          <div className="px-4 py-2.5 bg-slate-50 border-t border-line text-center">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-water-600 hover:underline"
            >
              {t('nav.notifications')} →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
