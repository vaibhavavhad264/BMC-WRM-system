import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Droplets,
  MessageSquareWarning,
  Building2,
  ShieldAlert,
  PlusCircle,
  ArrowRight,
  RefreshCw,
  FlaskConical,
  BellRing,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import ReservoirCard from '../components/ReservoirCard';
import ReservoirTrendModal from '../components/ReservoirTrendModal';
import RiskIndicatorCard from '../components/RiskIndicatorCard';
import MlShortagePredictionCard from '../components/MlShortagePredictionCard';
import WeatherMonitorSection from '../components/WeatherMonitorSection';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DashboardSkeleton,
  EmptyState,
  Select,
} from '../components/ui';
import { formatDate, formatShortDate, getCategoryLabel } from '../utils/formatters';
import { fetchMumbaiWeatherFallback } from '../utils/openMeteoClient';

const LINE_COLORS = ['#0284C7', '#0891B2', '#0B2545', '#16A34A', '#F59E0B', '#DC2626', '#6366F1'];

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  const [data, setData] = useState(null);
  const [weather, setWeather] = useState(null);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [publicComplaints, setPublicComplaints] = useState([]);
  const [zoneFilter, setZoneFilter] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedSource, setSelectedSource] = useState(null);

  const fetchReference = useCallback(async () => {
    try {
      const [zRes, wRes, wxRes] = await Promise.all([
        api.get('/zones'),
        api.get('/wards'),
        api.get('/weather/mumbai'),
      ]);
      setZones(zRes.data.zones || []);
      setWards(wRes.data.wards || []);
      if (wxRes.data?.available) {
        setWeather(wxRes.data);
      } else {
        const fallback = await fetchMumbaiWeatherFallback().catch(() => null);
        setWeather(fallback || wxRes.data || null);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (zoneFilter) params.zone = zoneFilter;
      if (wardFilter) params.ward = wardFilter;

      const [sumRes, compRes] = await Promise.all([
        api.get('/analytics/summary', { params }),
        api.get('/complaints/public', {
          params: {
            ...(zoneFilter ? { adminZoneCode: zoneFilter } : {}),
            ...(wardFilter ? { wardCode: wardFilter } : {}),
          },
        }),
      ]);
      setData(sumRes.data);
      setPublicComplaints((compRes.data.complaints || []).slice(0, 5));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [zoneFilter, wardFilter]);

  useEffect(() => {
    fetchReference();
  }, [fetchReference]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const filteredWards = useMemo(() => {
    if (!zoneFilter) return wards;
    return wards.filter((w) => w.adminZoneCode === zoneFilter);
  }, [wards, zoneFilter]);

  const trendChartData = useMemo(() => {
    if (!data?.sources?.length) return [];
    const byDate = new Map();
    for (const src of data.sources) {
      for (const r of src.history || []) {
        if (r.percentage === null || r.percentage === undefined) continue;
        const dayKey = new Date(r.observedAt).toISOString().slice(0, 10);
        if (!byDate.has(dayKey)) {
          byDate.set(dayKey, { dayKey, label: formatShortDate(r.observedAt) });
        }
        byDate.get(dayKey)[src.name] = r.percentage;
      }
    }
    return Array.from(byDate.values()).sort((a, b) => a.dayKey.localeCompare(b.dayKey));
  }, [data]);

  const wardChartData = useMemo(() => {
    if (!data?.wardRecords?.length) return [];
    const latestByWard = new Map();
    for (const rec of data.wardRecords) {
      if (!latestByWard.has(rec.wardCode)) {
        latestByWard.set(rec.wardCode, {
          wardCode: rec.wardCode,
          quantity: rec.quantity,
          period: rec.period,
          metricType: rec.metricType,
        });
      }
    }
    return Array.from(latestByWard.values()).slice(0, 10);
  }, [data]);

  return (
    <DashboardLayout
      title={t('dashboard.title')}
      subtitle={t('dashboard.subtitle')}
      breadcrumbs={[{ label: t('nav.home'), to: '/' }, { label: t('nav.dashboard') }]}
      actions={
        <div className="flex items-center gap-2">
          {user?.role === 'citizen' && (
            <Link to="/complaints/new">
              <Button size="sm" variant="water">
                <PlusCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('nav.reportIssue')}</span>
              </Button>
            </Link>
          )}
          <Button size="sm" variant="secondary" onClick={fetchDashboard}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('common.refresh')}</span>
          </Button>
        </div>
      }
    >
      {loading && !data ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Filter Bar */}
          <Card>
            <CardBody className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <Select
                  id="dash-zone"
                  value={zoneFilter}
                  onChange={(e) => {
                    setZoneFilter(e.target.value);
                    setWardFilter('');
                  }}
                  className="w-full sm:w-56"
                  aria-label="Filter by administrative zone"
                >
                  <option value="">{t('dashboard.allZones')}</option>
                  {zones.map((z) => (
                    <option key={z._id} value={z.zoneCode}>
                      {z.zoneName}
                    </option>
                  ))}
                </Select>

                <Select
                  id="dash-ward"
                  value={wardFilter}
                  onChange={(e) => setWardFilter(e.target.value)}
                  className="w-full sm:w-48"
                  aria-label="Filter by municipal ward"
                >
                  <option value="">{t('dashboard.allWards')}</option>
                  {filteredWards.map((w) => (
                    <option key={w._id} value={w.wardCode}>
                      {w.wardName} ({w.adminZoneCode})
                    </option>
                  ))}
                </Select>

                {(zoneFilter || wardFilter) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setZoneFilter('');
                      setWardFilter('');
                    }}
                  >
                    {t('common.clearFilters')}
                  </Button>
                )}
              </div>

              <div className="text-xs text-ink-muted">
                {t('status.Normal')} &gt;{data?.thresholds?.sourceNormalMinPct}% · {t('status.Warning')}{' '}
                {data?.thresholds?.sourceWarningMinPct}–{data?.thresholds?.sourceNormalMinPct}% ·{' '}
                {t('status.Critical')} &lt;{data?.thresholds?.sourceWarningMinPct}%
              </div>
            </CardBody>
          </Card>

          {/* Role-Specific Quick Banner (Citizen / Officer / Admin) */}
          {user?.role === 'citizen' && (
            <div className="rounded-card bg-navy text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-wider text-aqua font-semibold">
                  {t('dashboard.citizenBannerTag')}
                </div>
                <h2 className="text-lg font-bold">{t('dashboard.citizenBannerTitle')}</h2>
                <p className="text-xs text-slate-300">{t('dashboard.citizenBannerDesc')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link to="/complaints/new">
                  <Button variant="water">
                    <PlusCircle className="h-4 w-4" />
                    {t('nav.reportIssue')}
                  </Button>
                </Link>
                <Link to="/complaints">
                  <Button variant="secondary">{t('nav.myComplaints')}</Button>
                </Link>
              </div>
            </div>
          )}

          {user?.role === 'officer' && (
            <div className="rounded-card bg-navy text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-wider text-aqua font-semibold">
                  {t('dashboard.officerBannerTag')}
                </div>
                <h2 className="text-lg font-bold">{t('dashboard.officerBannerTitle')}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link to="/complaints">
                  <Button variant="water" size="sm">{t('nav.complaintQueue')}</Button>
                </Link>
                <Link to="/sources">
                  <Button variant="secondary" size="sm">{t('sources.addReading')}</Button>
                </Link>
                <Link to="/quality">
                  <Button variant="secondary" size="sm">{t('quality.logCheck')}</Button>
                </Link>
              </div>
            </div>
          )}

          {user?.role === 'admin' && (
            <div className="rounded-card bg-navy text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card">
              <div className="space-y-1">
                <div className="text-xs uppercase tracking-wider text-aqua font-semibold">
                  {t('dashboard.adminBannerTag')}
                </div>
                <h2 className="text-lg font-bold">{t('dashboard.adminBannerTitle')}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link to="/admin">
                  <Button variant="water" size="sm">{t('nav.admin')}</Button>
                </Link>
                <Link to="/admin/integrations">
                  <Button variant="secondary" size="sm">{t('nav.integrations')}</Button>
                </Link>
              </div>
            </div>
          )}

          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardBody className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-ink-muted">{t('dashboard.kpiReservoirs')}</div>
                  <div className="text-2xl font-bold text-navy mt-1">
                    {data?.metrics?.monitoredReservoirs ?? 7}
                  </div>
                  <div className="text-xs text-ink-muted mt-1">{t('dashboard.kpiReservoirsSub')}</div>
                </div>
                <div className="h-10 w-10 rounded-xl bg-water-50 text-water-600 flex items-center justify-center">
                  <Droplets className="h-5 w-5" />
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardBody className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-ink-muted">{t('dashboard.kpiOpenComplaints')}</div>
                  <div className="text-2xl font-bold text-navy mt-1">
                    {data?.metrics?.openComplaints ?? 0}
                  </div>
                  <div className="text-xs text-ink-muted mt-1">
                    {data?.metrics?.resolutionRate ?? 0}% {t('status.Resolved')} ({data?.metrics?.totalComplaints ?? 0})
                  </div>
                </div>
                <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <MessageSquareWarning className="h-5 w-5" />
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardBody className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-ink-muted">{t('dashboard.kpiWardRecords')}</div>
                  <div className="text-2xl font-bold text-navy mt-1">
                    {data?.metrics?.wardsWithRecords ?? 0} / {data?.metrics?.totalWards ?? 24}
                  </div>
                  <div className="text-xs text-ink-muted mt-1">{t('dashboard.kpiWardRecordsSub')}</div>
                </div>
                <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <Building2 className="h-5 w-5" />
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardBody className="flex items-start justify-between">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-ink-muted">{t('dashboard.kpiRisk')}</div>
                  <div>
                    <Badge status={data?.shortageRisk?.level || 'Insufficient data to assess risk'} />
                  </div>
                  <div className="text-xs text-ink-muted">
                    {data?.metrics?.activeAlertsCount ?? 0} {t('nav.alerts')}
                  </div>
                </div>
                <div className="h-10 w-10 rounded-xl bg-slate-100 text-navy flex items-center justify-center">
                  <ShieldAlert className="h-5 w-5" />
                </div>
              </CardBody>
            </Card>
          </div>

          {/* Live Mumbai Weather & Rainfall Monitoring (Open-Meteo) */}
          <WeatherMonitorSection weather={weather} compact />

          {/* Signature 7-Reservoir Visualization Grid */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-navy">{t('dashboard.reservoirsSectionTitle')}</h2>
                <p className="text-xs text-ink-muted">{t('dashboard.reservoirsSectionSub')}</p>
              </div>
              <Link to="/sources" className="text-xs font-semibold text-water-600 hover:underline inline-flex items-center gap-1">
                {t('dashboard.manageReadings')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {(data?.sources || []).map((source) => (
                <ReservoirCard
                  key={source._id}
                  source={source}
                  onViewTrend={(src) => setSelectedSource(src)}
                />
              ))}
            </div>
          </section>

          {/* Main Visualizations: Historical Trends + Ward Comparison */}
          <div className="grid lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 min-w-0">
              <CardHeader
                title={t('dashboard.historicalTrendTitle')}
                subtitle={t('dashboard.historicalTrendSub')}
              />
              <CardBody>
                {trendChartData.length >= 2 ? (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trendChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        {(data?.sources || []).map((src, idx) => (
                          <Line
                            key={src._id}
                            type="monotone"
                            dataKey={src.name}
                            stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                            strokeWidth={2}
                            dot={{ r: 3 }}
                            connectNulls
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState title={t('common.dataUnavailable')} />
                )}
              </CardBody>
            </Card>

            <Card className="lg:col-span-5 min-w-0">
              <CardHeader
                title={t('dashboard.wardChartTitle')}
                subtitle={t('dashboard.wardChartSub')}
                action={
                  <Link to="/wards" className="text-xs font-semibold text-water-600 hover:underline">
                    {t('common.viewAll')}
                  </Link>
                }
              />
              <CardBody>
                {wardChartData.length > 0 ? (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={wardChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="wardCode" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit=" MLD" />
                        <Tooltip formatter={(v) => [`${v} MLD`, 'MLD']} />
                        <Bar dataKey="quantity" fill="#0891B2" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState title={t('common.dataUnavailable')} />
                )}
              </CardBody>
            </Card>
          </div>

          {/* Operational Section */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 min-w-0 space-y-6">
              <RiskIndicatorCard risk={data?.shortageRisk} />
              <MlShortagePredictionCard />

              <Card>
                <CardHeader
                  title={t('dashboard.qualityCardTitle')}
                  subtitle={t('dashboard.qualityCardSub')}
                  action={
                    <Link to="/quality" className="text-xs font-semibold text-water-600 hover:underline">
                      {t('common.viewAll')}
                    </Link>
                  }
                />
                <CardBody className="space-y-2.5">
                  {(data?.qualityReadings || []).slice(0, 4).map((q) => (
                    <div
                      key={q._id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-line bg-slate-50/60 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">
                          {q.wardCode} · {q.samplingLocation}
                        </div>
                        <div className="text-ink-muted mt-0.5 font-mono">
                          pH: {q.pH ?? 'N/A'} · NTU: {q.turbidity ?? 'N/A'} · TDS: {q.tds ?? 'N/A'} mg/L
                        </div>
                      </div>
                      <Badge status={q.reviewStatus} />
                    </div>
                  ))}
                  {(!data?.qualityReadings || data.qualityReadings.length === 0) && (
                    <EmptyState icon={FlaskConical} title={t('common.noRecentObs')} />
                  )}
                </CardBody>
              </Card>
            </div>

            <div className="lg:col-span-6 min-w-0 space-y-6">
              <Card>
                <CardHeader
                  title={t('dashboard.alertsCardTitle')}
                  subtitle={t('dashboard.alertsCardSub')}
                  action={
                    <Link to="/alerts" className="text-xs font-semibold text-water-600 hover:underline">
                      {t('common.viewAll')}
                    </Link>
                  }
                />
                <CardBody className="space-y-2.5">
                  {(data?.activeAlerts || []).slice(0, 4).map((al) => (
                    <div
                      key={al._id}
                      className="flex items-start justify-between gap-3 p-3 rounded-xl border border-line bg-white text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-semibold text-ink">{al.title}</div>
                        <p className="text-ink-muted">{al.message}</p>
                        <p className="text-[11px] text-ink-subtle">{al.ruleExplained}</p>
                      </div>
                      <Badge status={al.severity} />
                    </div>
                  ))}
                  {(!data?.activeAlerts || data.activeAlerts.length === 0) && (
                    <EmptyState icon={BellRing} title={t('notifications.empty')} />
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title={t('dashboard.recentComplaintsTitle')}
                  subtitle={t('dashboard.recentComplaintsSub')}
                  action={
                    <Link to="/map" className="text-xs font-semibold text-water-600 hover:underline">
                      {t('nav.map')}
                    </Link>
                  }
                />
                <CardBody className="space-y-2.5">
                  {publicComplaints.map((c) => (
                    <div
                      key={c._id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-line bg-slate-50/50 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-navy">{c.complaintCode}</span>
                          <span className="text-ink-muted">{c.wardCode}</span>
                        </div>
                        <div className="font-medium text-ink truncate mt-0.5">{getCategoryLabel(c.category)}</div>
                        <div className="text-ink-muted truncate">
                          {c.locality} · {formatDate(c.createdAt)}
                        </div>
                      </div>
                      <Badge status={c.status} />
                    </div>
                  ))}
                  {publicComplaints.length === 0 && <EmptyState title={t('common.dataUnavailable')} />}
                </CardBody>
              </Card>
            </div>
          </div>
        </div>
      )}

      <ReservoirTrendModal
        source={selectedSource}
        open={Boolean(selectedSource)}
        onClose={() => setSelectedSource(null)}
      />
    </DashboardLayout>
  );
}
