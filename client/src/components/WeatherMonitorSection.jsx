import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  Droplets,
  Wind,
  Thermometer,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { Card, CardBody, CardHeader, Badge } from './ui';
import { formatDate, formatShortDate } from '../utils/formatters';

export function WeatherIcon({ iconName, className = 'h-6 w-6' }) {
  switch (iconName) {
    case 'sun':
      return <Sun className={`${className} text-amber-500`} />;
    case 'cloud-sun':
      return <CloudSun className={`${className} text-amber-500`} />;
    case 'cloud-fog':
      return <CloudFog className={`${className} text-slate-500`} />;
    case 'cloud-drizzle':
      return <CloudDrizzle className={`${className} text-water-500`} />;
    case 'cloud-rain':
      return <CloudRain className={`${className} text-water-600`} />;
    case 'cloud-lightning':
      return <CloudLightning className={`${className} text-indigo-600`} />;
    default:
      return <Cloud className={`${className} text-slate-500`} />;
  }
}

export default function WeatherMonitorSection({ weather, compact = false }) {
  const { t } = useTranslation();

  if (!weather) return null;

  if (!weather.available) {
    return (
      <Card>
        <CardHeader
          title={t('weather.sectionTitle')}
          subtitle={t('weather.attribution')}
        />
        <CardBody>
          <div className="p-4 rounded-xl border border-line bg-slate-50 text-sm text-ink-muted">
            {t('weather.unavailable')}
          </div>
        </CardBody>
      </Card>
    );
  }

  const cur = weather.current || {};
  const condKey = cur.condition?.key || 'cloudy';
  const combinedRainfall = [
    ...(weather.historicalRainfall || []).map((d) => ({
      label: formatShortDate(d.date),
      rainMm: d.precipitationMm ?? 0,
      isHistorical: true,
    })),
    ...(weather.forecast7Days || []).map((d) => ({
      label: formatShortDate(d.date),
      rainMm: d.precipitationMm ?? 0,
      isHistorical: false,
    })),
  ];

  return (
    <Card>
      <CardHeader
        title={t('weather.sectionTitle')}
        subtitle={`${t('weather.attribution')} · ${t('weather.lastUpdated')}: ${formatDate(weather.lastUpdatedAt, true)}`}
        action={
          compact && (
            <Link to="/weather" className="text-xs font-semibold text-water-600 hover:underline inline-flex items-center gap-1">
              {t('common.viewAll')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )
        }
      />
      <CardBody className="space-y-5">
        {weather.rainfallAlert?.active && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">{t('weather.heavyRainAlert')}</div>
              <div>{t('weather.heavyRainDesc', { threshold: weather.rainfallAlert.thresholdMm })}</div>
            </div>
          </div>
        )}

        {/* Current Mumbai weather metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="col-span-2 sm:col-span-1 lg:col-span-2 p-3.5 rounded-xl border border-water-200 bg-water-50/60 flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-white border border-water-100 flex items-center justify-center shrink-0">
              <WeatherIcon iconName={cur.condition?.icon} className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-ink-muted">Mumbai</div>
              <div className="text-xl font-bold text-navy">
                {cur.temperature !== null ? `${cur.temperature}°C` : '—'}
              </div>
              <div className="text-xs font-medium text-water-700 truncate">
                {t(`weather.conditions.${condKey}`)}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-line bg-white">
            <div className="text-[11px] text-ink-muted flex items-center gap-1">
              <Droplets className="h-3 w-3 text-water-600" /> {t('weather.todayRain')}
            </div>
            <div className="font-mono text-base font-bold text-navy mt-1">
              {weather.todayRainfallMm ?? 0} mm
            </div>
            <div className="text-[11px] text-ink-muted">
              {t('weather.rainProb')}: {weather.todayRainProb ?? '—'}%
            </div>
          </div>

          <div className="p-3 rounded-xl border border-line bg-white">
            <div className="text-[11px] text-ink-muted flex items-center gap-1">
              <Thermometer className="h-3 w-3 text-teal-600" /> {t('weather.humidity')}
            </div>
            <div className="font-mono text-base font-bold text-navy mt-1">
              {cur.humidity !== null ? `${cur.humidity}%` : '—'}
            </div>
            <div className="text-[11px] text-ink-muted">
              {t('weather.precipitation')}: {cur.precipitationMm ?? 0} mm
            </div>
          </div>

          <div className="p-3 rounded-xl border border-line bg-white col-span-2 sm:col-span-1 lg:col-span-2">
            <div className="text-[11px] text-ink-muted flex items-center gap-1">
              <Wind className="h-3 w-3 text-slate-600" /> {t('weather.windSpeed')}
            </div>
            <div className="font-mono text-base font-bold text-navy mt-1">
              {cur.windSpeedKmh !== null ? `${cur.windSpeedKmh} km/h` : '—'}
            </div>
            <div className="text-[11px] text-ink-muted">{t('weather.forecastLabel')}</div>
          </div>
        </div>

        {/* 7-day forecast strip */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-navy">{t('weather.forecast7Title')}</h4>
            <Badge tone="info">{t('weather.forecastLabel')}</Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {(weather.forecast7Days || []).map((day) => (
              <div
                key={day.date}
                className="p-2.5 rounded-xl border border-line bg-slate-50/70 text-center space-y-1 text-xs"
              >
                <div className="font-semibold text-ink">{formatShortDate(day.date)}</div>
                <div className="flex justify-center py-0.5">
                  <WeatherIcon iconName={day.condition?.icon} className="h-5 w-5" />
                </div>
                <div className="font-mono text-[11px] text-navy">
                  {day.tempMax ?? '—'}° / {day.tempMin ?? '—'}°
                </div>
                <div className="font-mono text-[11px] text-water-700 font-semibold">
                  {day.precipitationMm ?? 0} mm
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Historical vs Forecast Rainfall Bar Chart */}
        {!compact && combinedRainfall.length > 0 && (
          <div className="pt-2 border-t border-line space-y-2">
            <div>
              <h4 className="text-sm font-semibold text-navy">{t('weather.historyChartTitle')}</h4>
              <p className="text-xs text-ink-muted">{t('weather.historyChartSub')}</p>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={combinedRainfall}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis unit=" mm" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip formatter={(val) => [`${val} mm`, 'Rainfall']} />
                  <Bar dataKey="rainMm" radius={[4, 4, 0, 0]}>
                    {combinedRainfall.map((entry, idx) => (
                      <Cell key={idx} fill={entry.isHistorical ? '#0891B2' : '#0284C7'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
