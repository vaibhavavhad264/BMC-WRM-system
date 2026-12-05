import React from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, TrendingUp, Calendar, Database } from 'lucide-react';
import Badge from './ui/Badge';
import { formatDate, formatNumber, getDataSourceLabel } from '../utils/formatters';

export default function ReservoirCard({ source, onViewTrend, compact = false }) {
  const { t } = useTranslation();
  const latest = source.latestReading;
  const pct = latest?.percentage;
  const hasValidPct = pct !== null && pct !== undefined && !Number.isNaN(Number(pct));
  const clampedPct = hasValidPct ? Math.max(0, Math.min(100, Number(pct))) : 0;

  const fillColor =
    source.thresholdStatus === 'Critical'
      ? '#DC2626'
      : source.thresholdStatus === 'Warning'
      ? '#F59E0B'
      : '#0284C7';

  return (
    <div className="group bg-white border border-line rounded-card shadow-card hover:shadow-elevated hover:border-water-200 transition-all duration-200 flex flex-col overflow-hidden">
      {/* Top metadata */}
      <div className="p-4 pb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                source.withinMumbai
                  ? 'bg-water-50 text-water-700 border-water-200'
                  : 'bg-slate-50 text-slate-700 border-line'
              }`}
            >
              <MapPin className="h-3 w-3" />
              {source.withinMumbai ? t('common.withinMumbai') : t('common.outsideMumbai')}
            </span>
          </div>
          <h4 className="text-sm font-bold text-navy mt-2 truncate" title={source.name}>
            {source.name}
          </h4>
          <p className="text-xs text-ink-muted truncate" title={source.region}>
            {source.region}
          </p>
        </div>
        <Badge status={source.thresholdStatus} />
      </div>

      {/* Water-Fill Vessel Visualization */}
      <div className="px-4 py-2">
        <div className="relative h-20 w-full rounded-xl border border-line bg-slate-50 overflow-hidden flex items-center justify-between px-4">
          {hasValidPct ? (
            <div
              className="absolute inset-x-0 bottom-0 transition-all duration-500"
              style={{
                height: `${clampedPct}%`,
                background: `linear-gradient(180deg, ${fillColor}26 0%, ${fillColor}42 100%)`,
              }}
            >
              <svg
                viewBox="0 0 240 16"
                preserveAspectRatio="none"
                className="absolute -top-2.5 left-0 w-[200%] h-3 water-wave-path"
                aria-hidden="true"
              >
                <path
                  d="M0,8 C30,14 60,2 90,8 C120,14 150,2 180,8 C210,14 230,2 240,8 L240,16 L0,16 Z"
                  fill={fillColor}
                  fillOpacity="0.32"
                />
              </svg>
            </div>
          ) : (
            <div className="absolute inset-0 bg-slate-100/60" />
          )}

          <div className="relative z-10">
            <div className="text-[11px] font-medium text-ink-muted">{t('dashboard.latestLevel')}</div>
            {latest ? (
              <div className="font-mono text-base font-semibold text-navy mt-0.5">
                {formatNumber(latest.value)}{' '}
                <span className="text-xs font-sans font-medium text-ink-muted">{latest.unit}</span>
              </div>
            ) : (
              <div className="text-sm font-medium text-ink-muted mt-0.5">{t('common.noRecentObs')}</div>
            )}
          </div>

          <div className="relative z-10 text-right">
            {hasValidPct ? (
              <div className="text-2xl font-extrabold text-navy tabular-nums">
                {clampedPct.toFixed(1)}
                <span className="text-sm font-semibold text-ink-muted">%</span>
              </div>
            ) : (
              <span className="text-xs font-medium text-ink-muted bg-white/80 px-2 py-1 rounded border border-line">
                {t('common.pctUnavailable')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer provenance & trend button */}
      {!compact && (
        <div className="mt-auto px-4 py-3 border-t border-line bg-slate-50/50 flex items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 text-ink-muted">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {latest ? `${t('common.lastRecordedOn')}: ${formatDate(latest.observedAt)}` : t('common.noRecentObs')}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-ink-muted">
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {latest
                  ? latest.isSampleData
                    ? t('common.sampleReading')
                    : getDataSourceLabel(latest.dataSource)
                  : t('common.dataUnavailable')}
              </span>
            </div>
          </div>

          {onViewTrend && (
            <button
              type="button"
              onClick={() => onViewTrend(source)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-water-700 bg-water-50 hover:bg-water-100 border border-water-200 transition-colors shrink-0"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              {t('common.trend')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
