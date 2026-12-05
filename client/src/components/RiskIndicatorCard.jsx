import React from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, Info } from 'lucide-react';
import { Card, CardBody, CardHeader } from './ui/Card';
import Badge from './ui/Badge';

export default function RiskIndicatorCard({ risk }) {
  const { t } = useTranslation();
  if (!risk) return null;

  const rec = risk.recordsConsidered || {};
  const translatedLevel = t(`status.${risk.level}`, { defaultValue: risk.level });

  return (
    <Card>
      <CardHeader
        title={t('dashboard.kpiRisk')}
        subtitle={risk.disclaimer}
        action={<Badge status={risk.level} />}
      />
      <CardBody className="space-y-4">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-line">
          <ShieldAlert className="h-5 w-5 text-navy shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-sm font-semibold text-ink">
              {t('common.status')}: <span className="text-navy">{translatedLevel}</span>
            </div>
            <p className="text-xs text-ink-muted">{risk.recommendation}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 rounded-lg border border-line bg-white">
            <div className="text-ink-muted">{t('dashboard.kpiReservoirs')}</div>
            <div className="font-mono text-sm font-semibold text-ink mt-0.5">
              {rec.reservoirsWithValidReadings ?? 0} / {rec.totalReservoirs ?? 7}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-line bg-white">
            <div className="text-ink-muted">{t('status.Critical')}</div>
            <div className="font-mono text-sm font-semibold text-status-critical mt-0.5">
              {rec.criticalSources?.length ?? 0}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-line bg-white">
            <div className="text-ink-muted">{t('status.Warning')}</div>
            <div className="font-mono text-sm font-semibold text-amber-700 mt-0.5">
              {rec.warningSources?.length ?? 0}
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-line bg-white">
            <div className="text-ink-muted">{t('dashboard.kpiOpenComplaints')}</div>
            <div className="font-mono text-sm font-semibold text-ink mt-0.5">
              {rec.unresolvedLeakageOrSupplyComplaints ?? 0}
            </div>
          </div>
        </div>

        {rec.weatherSummary && (
          <div className="text-xs px-3 py-2 rounded-lg bg-water-50/70 border border-water-100 text-navy flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{t('weather.attribution')}:</strong> {t('weather.todayRain')}:{' '}
              {rec.weatherSummary.todayRainfallMm} mm · 7d: {rec.weatherSummary.forecast7DayTotalMm} mm
            </span>
          </div>
        )}

        <div className="space-y-1.5 border-t border-line pt-3">
          <ul className="space-y-1 text-xs text-ink-muted list-disc pl-4">
            {(risk.rulesApplied || []).map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ul>
          <p className="flex items-center gap-1.5 text-[11px] text-ink-muted pt-1">
            <Info className="h-3.5 w-3.5 shrink-0 text-water-600" />
            <span>{rec.rainfallNote}</span>
          </p>
        </div>
      </CardBody>
    </Card>
  );
}
