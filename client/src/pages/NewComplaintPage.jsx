import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Droplets,
  Gauge,
  FlaskConical,
  Wrench,
  Waves,
  Upload,
  MapPin,
  Send,
  Crosshair,
  ShieldAlert,
  Search,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import { Button, Card, CardBody, CardHeader, Input, Select, Textarea } from '../components/ui';

const CATEGORY_OPTIONS = [
  { key: 'pipeline_leakage', icon: Droplets },
  { key: 'low_supply', icon: Gauge },
  { key: 'water_contamination', icon: FlaskConical },
  { key: 'damaged_infrastructure', icon: Wrench },
  { key: 'overflowing_tank', icon: Waves },
];

const pinIcon = L.divIcon({
  className: 'custom-pin',
  html: '<div style="width:16px;height:16px;border-radius:9999px;background:#0284C7;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function PinPicker({ position, onPick }) {
  useMapEvents({
    click(e) {
      onPick({ lat: Number(e.latlng.lat.toFixed(5)), lng: Number(e.latlng.lng.toFixed(5)) });
    },
  });
  return position ? <Marker position={[position.lat, position.lng]} icon={pinIcon} /> : null;
}

export default function NewComplaintPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [wards, setWards] = useState([]);
  const [wardSearch, setWardSearch] = useState('');
  const [category, setCategory] = useState('pipeline_leakage');
  const [wardCode, setWardCode] = useState('');
  const [locality, setLocality] = useState('');
  const [description, setDescription] = useState('');
  const [pin, setPin] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get('/wards').then((res) => {
      const list = res.data.wards || [];
      setWards(list);
      if (list.length > 0) setWardCode(list[0].wardCode);
    });
  }, []);

  const filteredWards = useMemo(() => {
    const q = wardSearch.trim().toLowerCase();
    if (!q) return wards;
    return wards.filter(
      (w) =>
        w.wardCode.toLowerCase().includes(q) ||
        w.wardName.toLowerCase().includes(q) ||
        w.localities.toLowerCase().includes(q)
    );
  }, [wards, wardSearch]);

  useEffect(() => {
    if (filteredWards.length > 0 && !filteredWards.some((w) => w.wardCode === wardCode)) {
      setWardCode(filteredWards[0].wardCode);
    }
  }, [filteredWards, wardCode]);

  if (user && user.role !== 'citizen') {
    return (
      <DashboardLayout
        title={t('complaints.newTitle')}
        breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.reportIssue') }]}
      >
        <Card>
          <CardBody className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-2 text-sm">
              <div className="font-semibold text-ink">Citizen Account Required</div>
              <p className="text-ink-muted text-xs">
                Complaints are submitted by Citizen accounts and verified by Water Department Officers.
              </p>
            </div>
          </CardBody>
        </Card>
      </DashboardLayout>
    );
  }

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError('Supporting photo must be 3 MB or smaller.');
      return;
    }
    setError('');
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setError('Browser geolocation is unavailable; manual ward selection is sufficient.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPin({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      () => {
        setError('Location permission declined. Manual ward & landmark selection is sufficient.');
      }
    );
  };

  const selectedWardObj = wards.find((w) => w.wardCode === wardCode);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!wardCode || !locality.trim() || !description.trim()) {
      setError('Please select a ward, enter a locality/landmark, and describe the issue.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('wardCode', wardCode);
      fd.append('locality', locality.trim());
      fd.append('description', description.trim());
      if (pin) {
        fd.append('lat', String(pin.lat));
        fd.append('lng', String(pin.lng));
      }
      if (photo) {
        fd.append('photo', photo);
      }

      const res = await api.post('/complaints', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      navigate(`/complaints/${res.data.complaint._id}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title={t('complaints.newTitle')}
      subtitle={t('complaints.newSubtitle')}
      breadcrumbs={[
        { label: t('nav.dashboard'), to: '/dashboard' },
        { label: t('nav.myComplaints'), to: '/complaints' },
        { label: t('nav.reportIssue') },
      ]}
    >
      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        {error && (
          <div className="p-3.5 rounded-card border border-red-200 bg-red-50 text-xs text-red-800" role="alert">
            {error}
          </div>
        )}

        {/* Section 1: Issue Category */}
        <Card>
          <CardHeader title={t('complaints.step1')} subtitle={t('complaints.step1Sub')} />
          <CardBody>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CATEGORY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = category === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setCategory(opt.key)}
                    className={`text-left p-3.5 rounded-xl border transition-all ${
                      active
                        ? 'border-water-600 bg-water-50/70 ring-2 ring-water-600/20'
                        : 'border-line bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                          active ? 'bg-water-600 text-white' : 'bg-slate-100 text-ink-muted'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-semibold text-navy">{t(`categories.${opt.key}`)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardBody>
        </Card>

        {/* Section 2: Ward & Location with Search */}
        <Card>
          <CardHeader title={t('complaints.step2')} subtitle={t('complaints.step2Sub')} />
          <CardBody className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ward-search" className="block text-sm font-medium text-ink mb-1.5">
                  {t('complaints.wardSearch')}
                </label>
                <div className="relative">
                  <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
                  <input
                    id="ward-search"
                    type="text"
                    placeholder="Dadar, Bandra, Kurla, G/N..."
                    value={wardSearch}
                    onChange={(e) => setWardSearch(e.target.value)}
                    className="w-full h-10 rounded-control border border-line bg-white pl-9 pr-3 text-sm focus:border-water-600 focus:outline-none focus:ring-2 focus:ring-water-600/20"
                  />
                </div>
              </div>

              <Select
                id="comp-ward"
                label={t('complaints.wardLabel')}
                required
                value={wardCode}
                onChange={(e) => setWardCode(e.target.value)}
              >
                {filteredWards.map((w) => (
                  <option key={w._id} value={w.wardCode}>
                    {w.wardName} — {w.localities.split(',')[0]}
                  </option>
                ))}
              </Select>
            </div>

            <Input
              id="comp-locality"
              label={t('complaints.localityLabel')}
              required
              placeholder={t('complaints.localityPlaceholder')}
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
            />

            {selectedWardObj && (
              <div className="text-xs text-ink-muted bg-slate-50 border border-line rounded-lg px-3 py-2">
                {selectedWardObj.wardName}: <span className="text-ink font-medium">{selectedWardObj.localities}</span>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-water-600" />
                  {t('complaints.mapPinOptional')}
                </span>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="secondary" onClick={handleUseLocation}>
                    <Crosshair className="h-3.5 w-3.5" />
                    {t('complaints.useBrowserLoc')}
                  </Button>
                  {pin && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => setPin(null)}>
                      {t('complaints.clearPin')}
                    </Button>
                  )}
                </div>
              </div>

              <div className="h-56 w-full rounded-xl overflow-hidden border border-line">
                <MapContainer
                  center={[
                    selectedWardObj?.centroid?.lat || 19.076,
                    selectedWardObj?.centroid?.lng || 72.8777,
                  ]}
                  zoom={12}
                  className="h-full w-full"
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <PinPicker position={pin} onPick={setPin} />
                </MapContainer>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Section 3: Description & Photo */}
        <Card>
          <CardHeader title={t('complaints.step3')} subtitle={t('complaints.step3Sub')} />
          <CardBody className="space-y-4">
            <Textarea
              id="comp-desc"
              label={t('complaints.descLabel')}
              required
              rows={4}
              placeholder={t('complaints.descPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">
                {t('complaints.photoLabel')}
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-control border border-line bg-slate-50 hover:bg-slate-100 text-xs font-medium text-ink cursor-pointer transition-colors">
                  <Upload className="h-4 w-4 text-water-600" />
                  <span>{photo ? photo.name : t('complaints.chooseFile')}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="hidden" />
                </label>
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Complaint attachment preview"
                    className="h-20 w-28 object-cover rounded-lg border border-line"
                  />
                )}
              </div>
            </div>
          </CardBody>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => navigate('/complaints')}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="water" size="lg" disabled={submitting}>
            <Send className="h-4 w-4" />
            {submitting ? t('complaints.submitting') : t('complaints.submitBtn')}
          </Button>
        </div>
      </form>
    </DashboardLayout>
  );
}
