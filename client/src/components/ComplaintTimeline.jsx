import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Clock, XCircle, Wrench, ShieldCheck } from 'lucide-react';
import { formatDate } from '../utils/formatters';

const STEPS = [
  { key: 'Submitted', icon: Clock },
  { key: 'Verified', icon: ShieldCheck },
  { key: 'In Progress', icon: Wrench },
  { key: 'Resolved', icon: Check },
];

export default function ComplaintTimeline({ status, rejectionReason, statusHistory = [] }) {
  const { t } = useTranslation();
  const isRejected = status === 'Rejected';
  const activeIdx = STEPS.findIndex((s) => s.key === status);

  return (
    <div className="space-y-5">
      {isRejected ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3">
          <XCircle className="h-5 w-5 text-status-critical shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-red-900">{t('status.Rejected')}</div>
            <p className="text-xs text-red-800 mt-1">
              {rejectionReason || 'No reason documented.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const completed = activeIdx >= idx;
            const current = activeIdx === idx;
            return (
              <div
                key={step.key}
                className={`rounded-xl border p-3 transition-colors ${
                  current
                    ? 'border-water-600 bg-water-50/70'
                    : completed
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-line bg-slate-50/60 opacity-65'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`h-6 w-6 rounded-full flex items-center justify-center text-white text-xs shrink-0 ${
                      current ? 'bg-water-600' : completed ? 'bg-status-success' : 'bg-slate-300'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-ink">{t(`status.${step.key}`)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {t('complaints.auditHistory')}
        </h4>
        <div className="space-y-3 border-l-2 border-line ml-2.5 pl-4">
          {statusHistory.map((item, idx) => (
            <div key={idx} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-water-600 ring-4 ring-white" />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-sm font-semibold text-ink">
                  {item.oldStatus
                    ? `${t(`status.${item.oldStatus}`, { defaultValue: item.oldStatus })} → ${t(
                        `status.${item.newStatus}`,
                        { defaultValue: item.newStatus }
                      )}`
                    : t(`status.${item.newStatus}`, { defaultValue: item.newStatus })}
                </div>
                <span className="text-xs text-ink-muted">{formatDate(item.changedAt, true)}</span>
              </div>
              {item.note && <p className="text-xs text-ink-muted mt-0.5">{item.note}</p>}
              {item.changedByName && (
                <p className="text-[11px] text-ink-subtle mt-0.5">{item.changedByName}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
