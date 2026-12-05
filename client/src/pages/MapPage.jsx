import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { Droplets, MapPin, Filter, AlertCircle } from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Select } from '../components/ui';
import { COMPLAINT_CATEGORIES, formatDate, getCategoryLabel } from '../utils/formatters';

const STATUS_COLOR = {
  Submitted: '#0284C7',
  Verified: '#F59E0B',
  'In Progress': '#0891B2',
  Resolved: '#16A34A',
  Rejected: '#DC2626',
};

export default function MapPage() {
  const { t } = useTranslation();
  const [sources, setSources] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);

  const [zoneFilter, setZoneFilter] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showSources, setShowSources] = useState(true);
  const [showComplaints, setShowComplaints] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/sources'), api.get('/zones'), api.get('/wards')]).then(([sRes, zRes, wRes]) => {
      setSources(sRes.data.sources || []);
      setZones(zRes.data.zones || []);
      setWards(wRes.data.wards || []);
    });
  }, []);

  useEffect(() => {
    const params = {};
    if (zoneFilter) params.adminZoneCode = zoneFilter;
    if (wardFilter) params.wardCode = wardFilter;
    if (categoryFilter) params.category = categoryFilter;
    if (statusFilter) params.status = statusFilter;
    api.get('/complaints/public', { params }).then((res) => setComplaints(res.data.complaints || []));
  }, [zoneFilter, wardFilter, categoryFilter, statusFilter]);

  const filteredWards = useMemo(() => {
    if (!zoneFilter) return wards;
    return wards.filter((w) => w.adminZoneCode === zoneFilter);
  }, [wards, zoneFilter]);

  const pinnedComplaints = complaints.filter(
    (c) => c.approxCoordinates?.lat != null && c.approxCoordinates?.lng != null
  );
  const unpinnedComplaints = complaints.filter(
    (c) => c.approxCoordinates?.lat == null || c.approxCoordinates?.lng == null
  );

  return (
    <DashboardLayout
      title={t('map.title')}
      subtitle={t('map.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.map') }]}
    >
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left Filter & Unpinned Panel */}
        <div className="lg:col-span-4 min-w-0 space-y-4">
          <Card>
            <CardHeader
              title={t('map.filtersTitle')}
              subtitle={t('map.filtersSub')}
              action={<Filter className="h-4 w-4 text-ink-muted" />}
            />
            <CardBody className="space-y-3">
              <div className="flex items-center gap-4 text-xs font-medium">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSources}
                    onChange={(e) => setShowSources(e.target.checked)}
                    className="rounded border-line text-water-600 focus:ring-water-600"
                  />
                  <span>{t('map.layerSources')}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showComplaints}
                    onChange={(e) => setShowComplaints(e.target.checked)}
                    className="rounded border-line text-water-600 focus:ring-water-600"
                  />
                  <span>{t('map.layerComplaints')}</span>
                </label>
              </div>

              <Select
                id="map-zone"
                label={t('dashboard.allZones')}
                value={zoneFilter}
                onChange={(e) => {
                  setZoneFilter(e.target.value);
                  setWardFilter('');
                }}
              >
                <option value="">{t('dashboard.allZones')}</option>
                {zones.map((z) => (
                  <option key={z._id} value={z.zoneCode}>
                    {z.zoneName}
                  </option>
                ))}
              </Select>

              <Select
                id="map-ward"
                label={t('complaints.wardLabel')}
                value={wardFilter}
                onChange={(e) => setWardFilter(e.target.value)}
              >
                <option value="">{t('complaints.allWards')}</option>
                {filteredWards.map((w) => (
                  <option key={w._id} value={w.wardCode}>
                    {w.wardName} ({w.localities.split(',')[0]})
                  </option>
                ))}
              </Select>

              <Select
                id="map-cat"
                label={t('complaints.allCategories')}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">{t('complaints.allCategories')}</option>
                {Object.keys(COMPLAINT_CATEGORIES).map((k) => (
                  <option key={k} value={k}>
                    {t(`categories.${k}`)}
                  </option>
                ))}
              </Select>

              <Select
                id="map-status"
                label={t('common.status')}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">{t('complaints.allStatuses')}</option>
                {['Submitted', 'Verified', 'In Progress', 'Resolved', 'Rejected'].map((s) => (
                  <option key={s} value={s}>
                    {t(`status.${s}`)}
                  </option>
                ))}
              </Select>

              {(zoneFilter || wardFilter || categoryFilter || statusFilter) && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setZoneFilter('');
                    setWardFilter('');
                    setCategoryFilter('');
                    setStatusFilter('');
                  }}
                >
                  Reset Map Filters
                </Button>
              )}

              {/* Map Legend */}
              <div className="pt-3 border-t border-line space-y-2 text-xs">
                <div className="font-semibold text-ink">Map Legend</div>
                <div className="grid grid-cols-2 gap-1.5 text-ink-muted">
                  <div className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-navy border-2 border-aqua inline-block" />
                    Reservoir (Within/Out)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7] inline-block" />
                    Submitted
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] inline-block" />
                    Verified
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0891B2] inline-block" />
                    In Progress
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A] inline-block" />
                    Resolved
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626] inline-block" />
                    Rejected
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Unpinned Complaints List (when coordinates unavailable — never invent coordinates) */}
          <Card>
            <CardHeader
              title={`Unpinned Reports (${unpinnedComplaints.length})`}
              subtitle="Records without map coordinates are listed here instead of guessing pins"
            />
            <CardBody className="space-y-2.5">
              {unpinnedComplaints.length > 0 ? (
                unpinnedComplaints.map((c) => (
                  <div key={c._id} className="p-3 rounded-lg border border-line bg-slate-50 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-navy">{c.complaintCode}</span>
                      <Badge status={c.status} />
                    </div>
                    <div className="font-medium text-ink">
                      Ward {c.wardCode} · {c.locality}
                    </div>
                    <div className="text-ink-muted">{getCategoryLabel(c.category)}</div>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={MapPin}
                  title="All matching complaints have coordinates"
                  description="Complaints submitted without map pins appear automatically in this list."
                />
              )}
            </CardBody>
          </Card>
        </div>

        {/* Right Interactive Leaflet Map */}
        <div className="lg:col-span-8 min-w-0 lg:sticky lg:top-20 space-y-3">
          <Card className="overflow-hidden">
            <div className="h-[560px] w-full">
              <MapContainer center={[19.22, 72.98]} zoom={10} className="h-full w-full">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {showSources &&
                  sources
                    .filter((s) => s.coordinates?.lat != null && s.coordinates?.lng != null)
                    .map((src) => (
                      <CircleMarker
                        key={src._id}
                        center={[src.coordinates.lat, src.coordinates.lng]}
                        radius={10}
                        pathOptions={{
                          color: '#0B2545',
                          fillColor: src.withinMumbai ? '#06B6D4' : '#0284C7',
                          fillOpacity: 0.9,
                          weight: 2.5,
                        }}
                      >
                        <Popup>
                          <div className="text-xs space-y-1 min-w-[180px]">
                            <div className="font-bold text-navy flex items-center gap-1">
                              <Droplets className="h-3.5 w-3.5 text-water-600" />
                              {src.name}
                            </div>
                            <div className="text-ink-muted">
                              {src.withinMumbai ? 'Within Mumbai' : 'Outside Mumbai'} · {src.region}
                            </div>
                            <div className="pt-1 border-t border-line">
                              <strong>Latest:</strong>{' '}
                              {src.latestReading
                                ? `${src.latestReading.value} ${src.latestReading.unit}${
                                    src.latestReading.percentage !== null ? ` (${src.latestReading.percentage}%)` : ''
                                  }`
                                : 'No reading'}
                            </div>
                            <div className="text-[11px] text-ink-muted">
                              Observed: {src.latestReading ? formatDate(src.latestReading.observedAt) : 'N/A'}
                            </div>
                          </div>
                        </Popup>
                      </CircleMarker>
                    ))}

                {showComplaints &&
                  pinnedComplaints.map((c) => (
                    <CircleMarker
                      key={c._id}
                      center={[c.approxCoordinates.lat, c.approxCoordinates.lng]}
                      radius={7}
                      pathOptions={{
                        color: '#FFFFFF',
                        fillColor: STATUS_COLOR[c.status] || '#0284C7',
                        fillOpacity: 0.9,
                        weight: 2,
                      }}
                    >
                      <Popup>
                        <div className="text-xs space-y-1 min-w-[180px]">
                          <div className="font-mono font-bold text-navy">{c.complaintCode}</div>
                          <div className="font-semibold">{getCategoryLabel(c.category)}</div>
                          <div className="text-ink-muted">
                            Ward {c.wardCode} · {c.locality}
                          </div>
                          <div>
                            <strong>Status:</strong> {c.status}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            Reported: {formatDate(c.createdAt)} · Approximate marker
                          </div>
                        </div>
                      </Popup>
                    </CircleMarker>
                  ))}
              </MapContainer>
            </div>
          </Card>

          <div className="flex items-start gap-2 text-xs text-ink-muted px-1">
            <AlertCircle className="h-4 w-4 text-water-600 shrink-0 mt-0.5" />
            <span>
              OpenStreetMap tiles provide civic reference context only (not official cadastral boundaries). Citizen
              personal details and exact residential addresses are omitted for privacy.
            </span>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
