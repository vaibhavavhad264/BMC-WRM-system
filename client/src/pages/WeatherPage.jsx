import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw, MapPin } from 'lucide-react';
import api from '../services/api';
import { fetchMumbaiWeatherFallback, fetchReservoirWeatherFallback } from '../utils/openMeteoClient';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import WeatherMonitorSection, { WeatherIcon } from '../components/WeatherMonitorSection';
import { Badge, Button, Card, CardBody, CardHeader, DashboardSkeleton } from '../components/ui';

export default function WeatherPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const isStaff = user?.role === 'officer' || user?.role === 'admin';

  const [mumbaiWeather, setMumbaiWeather] = useState(null);
  const [reservoirWeather, setReservoirWeather] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const resolveWeatherFallback = async (mumbaiData, reservoirItems) => {
    let resolvedMumbai = mumbaiData;
    let resolvedReservoirs = reservoirItems || [];

    if (!resolvedMumbai?.available) {
      const fb = await fetchMumbaiWeatherFallback().catch(() => null);
      if (fb) resolvedMumbai = fb;
    }
    if (resolvedReservoirs.length === 0) {
      const srcRes = await api.get('/sources').catch(() => null);
      const sources = srcRes?.data?.sources || [];
      if (sources.length > 0) {
        resolvedReservoirs = await fetchReservoirWeatherFallback(sources).catch(() => []);
      }
    }
    setMumbaiWeather(resolvedMumbai || null);
    setReservoirWeather(resolvedReservoirs);
  };

  const loadWeather = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, rRes] = await Promise.all([
        api.get('/weather/mumbai'),
        api.get('/weather/reservoirs'),
      ]);
      await resolveWeatherFallback(mRes.data, rRes.data.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeather();
  }, [loadWeather]);

  const handleForceRefresh = async () => {
    setRefreshing(true);
    try {
      if (isStaff) {
        const res = await api.post('/weather/refresh');
        await resolveWeatherFallback(res.data.mumbai, res.data.reservoirs?.items);
      } else {
        await loadWeather();
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <DashboardLayout
      title={t('weather.pageTitle')}
      subtitle={t('weather.pageSubtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.weather') }]}
      actions={
        <Button size="sm" variant="secondary" onClick={handleForceRefresh} disabled={refreshing}>
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{t('common.refresh')}</span>
        </Button>
      }
    >
      {loading && !mumbaiWeather ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          <WeatherMonitorSection weather={mumbaiWeather} />

          <Card>
            <CardHeader
              title={t('weather.reservoirWeatherTitle')}
              subtitle={t('weather.attribution')}
            />
            <CardBody>
              {reservoirWeather.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {reservoirWeather.map((item) => {
                    const condKey = item.condition?.key || 'cloudy';
                    return (
                      <div
                        key={item.sourceId}
                        className="p-4 rounded-xl border border-line bg-slate-50/60 space-y-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-navy truncate">{item.name}</div>
                            <div className="text-[11px] text-ink-muted flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {item.withinMumbai ? t('common.withinMumbai') : t('common.outsideMumbai')}
                            </div>
                          </div>
                          <WeatherIcon iconName={item.condition?.icon} className="h-6 w-6 shrink-0" />
                        </div>

                        <div className="flex items-baseline justify-between pt-1 border-t border-line">
                          <span className="text-lg font-bold text-navy font-mono">
                            {item.temperature !== null ? `${item.temperature}°C` : '—'}
                          </span>
                          <Badge tone="info">{t(`weather.conditions.${condKey}`)}</Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] text-ink-muted">
                          <div>
                            {t('weather.todayRain')}:{' '}
                            <strong className="text-navy font-mono">{item.todayForecastRainMm ?? 0} mm</strong>
                          </div>
                          <div>
                            {t('weather.humidity')}:{' '}
                            <strong className="text-navy font-mono">{item.humidity ?? '—'}%</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-sm text-ink-muted">{t('weather.unavailable')}</div>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
