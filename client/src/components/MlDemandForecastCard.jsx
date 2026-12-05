import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TrendingUp, RefreshCw, Info, AlertCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../services/api';
import { Card, CardBody, CardHeader } from './ui/Card';
import Badge from './ui/Badge';
import Button from './ui/Button';
import { formatDate, formatNumber } from '../utils/formatters';

export default function MlDemandForecastCard() {
  const { t } = useTranslation();

  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadForecast = async (force = false) => {
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      const fcRes = await api.get('/ml/demand-forecast', {
        params: force ? { refresh: 'true' } : {},
      });
      setForecast(fcRes.data);
    } catch {
      setForecast({ available: false });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadForecast(false);
  }, []);

  // Historical points on `actualMld`, last point bridged into `predictedMld` dashed segment
  const chartData = useMemo(() => {
    const history = forecast?.historical_series || [];
    if (history.length === 0 || !forecast?.available) return [];

    const pts = history.map((item, idx) => ({
      period: item.period,
      actualMld: item.water_demand_mld,
      predictedMld: idx === history.length - 1 ? item.water_demand_mld : null,
      tempC: item.avg_temp_c,
      rainMm: item.monthly_rainfall_mm,
    }));

    pts.push({
      period: forecast.forecastPeriod || 'Next Month',
      actualMld: null,
      predictedMld: forecast.predicted_demand_mld,
      tempC: forecast.inputs_used?.avg_temp_c,
      rainMm: forecast.inputs_used?.monthly_rainfall_mm,
    });

    return pts;
  }, [forecast]);

  const changePct = forecast?.change_pct ?? 0;
  const changeTone = changePct > 2 ? 'warning' : changePct < -2 ? 'normal' : 'info';

  return (
    <Card>
      <CardHeader
        title={t('ml.demandCardTitle')}
        subtitle={t('ml.demandCardSub')}
        action={
          <div className="flex items-center gap-2">
            {forecast?.available && (
              <Badge tone={changeTone}>
                {changePct > 0 ? `+${changePct}%` : `${changePct}%`}
              </Badge>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => loadForecast(true)}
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="h-16 rounded-xl bg-slate-100" />
              <div className="h-16 rounded-xl bg-slate-100" />
              <div className="h-16 rounded-xl bg-slate-100" />
            </div>
            <div className="h-64 rounded-xl bg-slate-100" />
          </div>
        ) : !forecast?.available ? (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-slate-50 border border-line text-xs text-ink-muted">
            <AlertCircle className="h-4 w-4 text-ink-subtle shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-ink">{t('ml.demandUnavailableTitle')}</div>
              <p className="mt-0.5">{t('ml.demandUnavailableSub')}</p>
            </div>
          </div>
        ) : (
          <>
            {/* Summary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl border border-line bg-slate-50">
                <div className="text-xs text-ink-muted">{t('ml.latestDemand')}</div>
                <div className="font-mono text-lg font-bold text-ink mt-1">
                  {formatNumber(forecast.prev_month_demand_mld)} <span className="text-xs font-normal">MLD</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-water-200 bg-water-50/60">
                <div className="flex items-center gap-1.5 text-xs text-water-700 font-medium">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>
                    {t('ml.predictedDemand')} ({forecast.forecastPeriod})
                  </span>
                </div>
                <div className="font-mono text-lg font-bold text-navy mt-1">
                  {formatNumber(forecast.predicted_demand_mld)} <span className="text-xs font-normal">MLD</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-line bg-white">
                <div className="text-xs text-ink-muted">{t('ml.forecastWeatherInputs')}</div>
                <div className="font-mono text-xs font-semibold text-ink mt-1.5">
                  {forecast.inputs_used?.avg_temp_c ?? '—'} °C · {forecast.inputs_used?.monthly_rainfall_mm ?? '—'} mm
                </div>
                <div className="text-[11px] text-ink-subtle mt-0.5">
                  {forecast.inputs_used?.weather_input_is_climate_estimate
                    ? t('ml.climateEstimateTag')
                    : t('ml.liveWeatherTag')}
                </div>
              </div>
            </div>

            {/* Recharts Historical vs Forecast Chart */}
            {chartData.length > 0 && (
              <div className="h-64 w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 16, left: 6, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="period"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      tickMargin={6}
                      minTickGap={24}
                      padding={{ left: 12, right: 12 }}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      unit=" MLD"
                      width={78}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        val != null ? `${formatNumber(val)} MLD` : '—',
                        name,
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="actualMld"
                      name={t('ml.legendHistorical')}
                      stroke="#0B2545"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#0B2545' }}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="predictedMld"
                      name={t('ml.legendPredicted')}
                      stroke="#0284C7"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      dot={{ r: 4, fill: '#0284C7' }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Plain Civic Footer Note */}
            <div className="space-y-1.5 border-t border-line pt-3 text-[11px] text-ink-muted">
              <div className="flex items-start gap-1.5">
                <Info className="h-3.5 w-3.5 shrink-0 text-water-600 mt-0.5" />
                <span>
                  {t('ml.demandDataNote', {
                    date: formatDate(forecast.predicted_at, true),
                  })}
                </span>
              </div>
              <p className="text-ink-subtle">{t('ml.demandDisclaimerShort')}</p>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
