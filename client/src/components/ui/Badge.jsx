import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  Info,
  HelpCircle,
  XCircle,
} from 'lucide-react';

const TONES = {
  normal: {
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: CheckCircle2,
  },
  warning: {
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: AlertTriangle,
  },
  critical: {
    cls: 'bg-red-50 text-red-800 border-red-200',
    icon: AlertOctagon,
  },
  info: {
    cls: 'bg-water-50 text-water-700 border-water-200',
    icon: Info,
  },
  neutral: {
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Clock,
  },
  muted: {
    cls: 'bg-slate-50 text-ink-muted border-line',
    icon: HelpCircle,
  },
  rejected: {
    cls: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: XCircle,
  },
};

export function getStatusTone(status) {
  switch (status) {
    case 'Normal':
    case 'Low':
    case 'Low Risk':
    case 'Resolved':
    case 'Within configured range':
      return 'normal';
    case 'Warning':
    case 'Moderate':
    case 'Moderate Risk':
    case 'Verified':
    case 'In Progress':
    case 'Review required':
    case 'warning':
      return 'warning';
    case 'Critical':
    case 'High':
    case 'High Risk':
    case 'critical':
      return 'critical';
    case 'Rejected':
      return 'rejected';
    case 'Submitted':
    case 'info':
      return 'info';
    case 'No recent data':
    case 'Data unavailable':
    case 'Insufficient data to assess risk':
    case 'No percentage':
      return 'muted';
    default:
      return 'neutral';
  }
}

export default function Badge({ tone, status, children, icon: CustomIcon, className = '' }) {
  const { t } = useTranslation();
  const rawKey = status || (typeof children === 'string' ? children : '');
  const resolvedTone = tone || getStatusTone(rawKey);
  const cfg = TONES[resolvedTone] || TONES.neutral;
  const Icon = CustomIcon || cfg.icon;

  const translatedStatus = status ? t(`status.${status}`, { defaultValue: status }) : null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap ${cfg.cls} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{children || translatedStatus}</span>
    </span>
  );
}
