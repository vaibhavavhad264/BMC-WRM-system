import React from 'react';
import { useTranslation } from 'react-i18next';

export default function BrandLogo({ dark = false, compact = false }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-2.5 select-none min-w-0 max-w-full">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-white shadow-sm ring-1 ring-white/10 shrink-0">
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M18 4C18 4 8.5 14.2 8.5 21.2C8.5 26.4467 12.7533 30.7 18 30.7C23.2467 30.7 27.5 26.4467 27.5 21.2C27.5 14.2 18 4 18 4Z"
            fill="#0284C7"
            fillOpacity="0.3"
            stroke="#38BDF8"
            strokeWidth="1.75"
          />
          <path
            d="M9.6 22.2C11.8 20.6 14.4 20.6 16.8 22.1C19.2 23.6 22.1 23.6 26.4 21.7"
            stroke="#06B6D4"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="18" cy="16.5" r="2" fill="#E0F2FE" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight min-w-0 flex-1 overflow-hidden">
          <div className={`text-sm font-bold tracking-tight truncate ${dark ? 'text-white' : 'text-navy'}`}>
            {t('app.shortName')}
          </div>
          <div className={`text-[11px] font-medium truncate ${dark ? 'text-slate-300' : 'text-ink-muted'}`}>
            {t('app.civicSubtitle')}
          </div>
        </div>
      )}
    </div>
  );
}
