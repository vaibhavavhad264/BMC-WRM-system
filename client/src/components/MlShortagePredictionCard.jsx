import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Droplets, RefreshCw, Info, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { Card, CardBody, CardHeader } from './ui/Card';
import Badge from './ui/Badge';
import Button from './ui/Button';
import { formatDate, formatNumber } from '../utils/formatters';

export default function MlShortagePredictionCard({ refreshTrigger = 0 }) {
  const { t } = useTranslation();

  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadPrediction = async (force = false) => {
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      const predRes = await api.get('/ml/shortage-risk', {
        params: force ? { refresh: 'true' } : {},
      });
      setPrediction(predRes.data);
    } catch {
      setPrediction({ available: false });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadPrediction(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger]);

  const inputs = prediction?.inputs_used || {};
  const factors = prediction?.contributing_factors || [];

  return (
    <Card>
      <CardHeader
        title={t('ml.shortageCardTitle')}
        subtitle={t('ml.shortageCardSub')}
        action={
          <div className="flex items-center gap-2">
            {prediction?.available && !prediction?.insufficientData && prediction?.predicted_risk && (
              <Badge status={prediction.predicted_risk} />
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => loadPrediction(true)}
              disabled={refreshing || loading}
              aria-label={t('common.refresh')}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        }
      />
      <CardBody className="space-y-4">
        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-14 rounded-xl bg-slate-100" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="h-14 rounded-lg bg-slate-100" />
              <div className="h-14 rounded-lg bg-slate-100" />
              <div className="h-14 rounded-lg bg-slate-100" />
            </div>
          </div>
        ) : !prediction?.available ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-line text-xs text-ink-muted">
            <AlertCircle className="h-4 w-4 text-ink-subtle shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-ink">{t('ml.serviceUnavailableTitle')}</div>
              <p className="mt-0.5">{t('ml.serviceUnavailableSub')}</p>
            </div>
          </div>
        ) : prediction?.insufficientData ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">{t('ml.insufficientData')}</div>
              <p className="mt-0.5 text-amber-800">{t('ml.insufficientDataSub')}</p>
            </div>
          </div>
        ) : (
          <>
            {/* Forecast Result Banner */}
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-line">
              <Droplets className="h-5 w-5 text-water-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-ink">
                  {t('ml.predictedCategory')}:{' '}
                  <span className="text-navy">
                    {t(`status.${prediction.predicted_risk}`, {
                      defaultValue: prediction.predicted_risk,
                    })}
                  </span>
                </div>
                <div className="text-xs text-ink-muted">
                  {t('ml.predictionDate')}: {formatDate(prediction.predicted_at, true)}
                </div>
              </div>
            </div>

            {/* Key Inputs Considered */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg border border-line bg-white">
                <div className="text-ink-muted truncate">{t('ml.inputStorage')}</div>
                <div className="font-mono text-sm font-semibold text-ink mt-0.5">
                  {inputs.reservoir_storage_pct ?? '—'}%
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-line bg-white">
                <div className="text-ink-muted truncate">{t('ml.inputRainfall')}</div>
                <div className="font-mono text-sm font-semibold text-ink mt-0.5">
                  {inputs.rainfall_last_30d_mm ?? '—'} mm
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-line bg-white">
                <div className="text-ink-muted truncate">{t('ml.inputTemp')}</div>
                <div className="font-mono text-sm font-semibold text-ink mt-0.5">
                  {inputs.avg_temp_c ?? '—'} °C
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-line bg-white">
                <div className="text-ink-muted truncate">{t('ml.inputConsumption')}</div>
                <div className="font-mono text-sm font-semibold text-ink mt-0.5">
                  {formatNumber(inputs.water_consumption_mld)} MLD
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-line bg-white">
                <div className="text-ink-muted truncate">{t('ml.inputComplaints')}</div>
                <div className="font-mono text-sm font-semibold text-ink mt-0.5">
                  {inputs.unresolved_leak_complaints ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-line bg-white">
                <div className="text-ink-muted truncate">{t('ml.inputMonth')}</div>
                <div className="font-mono text-sm font-semibold text-ink mt-0.5">
                  {inputs.month ?? '—'}
                </div>
              </div>
            </div>

            {/* Contributing Factors */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-ink">{t('ml.contributingFactors')}</div>
              <ul className="space-y-1 text-xs text-ink-muted list-disc pl-4">
                {factors.map((key) => (
                  <li key={key}>{t(`ml.factors.${key}`, { defaultValue: key })}</li>
                ))}
              </ul>
            </div>

            {/* Summary Note */}
            <div className="space-y-1.5 border-t border-line pt-3 text-[11px] text-ink-muted">
              <div className="flex items-start gap-1.5">
                <Info className="h-3.5 w-3.5 shrink-0 text-water-600 mt-0.5" />
                <span>
                  {t('ml.shortageDataNote', {
                    reservoirs: prediction.dataContext?.reservoirsEvaluated ?? 0,
                    total: prediction.dataContext?.totalReservoirs ?? 7,
                  })}
                </span>
              </div>
              <p className="text-ink-subtle">{t('ml.syntheticDisclaimerShort')}</p>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
