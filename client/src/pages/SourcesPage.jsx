import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, MapPin, ShieldAlert } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import ReservoirCard from '../components/ReservoirCard';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  Select,
  Textarea,
} from '../components/ui';
import { formatDate, formatShortDate, getDataSourceLabel } from '../utils/formatters';

export default function SourcesPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const canEdit = user?.role === 'officer' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  const [sources, setSources] = useState([]);
  const [thresholds, setThresholds] = useState(null);
  const [activeSource, setActiveSource] = useState(null);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingReading, setEditingReading] = useState(null);
  const [form, setForm] = useState({
    sourceId: '',
    value: '',
    unit: 'ML',
    percentage: '',
    observedAt: new Date().toISOString().slice(0, 10),
    dataSource: 'manual',
    remarks: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadSources = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/sources');
      const list = res.data.sources || [];
      setSources(list);
      setThresholds(res.data.thresholds);
      setActiveSource((prev) => list.find((s) => s._id === prev?._id) || list[0] || null);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async (sourceId) => {
    if (!sourceId) return;
    try {
      const res = await api.get(`/sources/${sourceId}/readings`);
      setReadings(res.data.readings || []);
    } catch {
      setReadings([]);
    }
  }, []);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  useEffect(() => {
    if (activeSource?._id) {
      loadHistory(activeSource._id);
    }
  }, [activeSource, loadHistory]);

  const openAddModal = (source) => {
    setEditingReading(null);
    setForm({
      sourceId: source?._id || activeSource?._id || '',
      value: '',
      unit: 'ML',
      percentage: '',
      observedAt: new Date().toISOString().slice(0, 10),
      dataSource: 'manual',
      remarks: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (r) => {
    setEditingReading(r);
    setForm({
      sourceId: r.sourceId,
      value: String(r.value),
      unit: r.unit,
      percentage: r.percentage !== null && r.percentage !== undefined ? String(r.percentage) : '',
      observedAt: new Date(r.observedAt).toISOString().slice(0, 10),
      dataSource: r.dataSource,
      remarks: r.remarks || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.sourceId || form.value === '') {
      setFormError('Source and observed value are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        value: Number(form.value),
        unit: form.unit,
        percentage: form.percentage === '' ? null : Number(form.percentage),
        observedAt: form.observedAt,
        dataSource: form.dataSource,
        remarks: form.remarks,
      };
      if (editingReading) {
        await api.put(`/readings/${editingReading._id}`, payload);
      } else {
        await api.post(`/sources/${form.sourceId}/readings`, payload);
      }
      setModalOpen(false);
      await loadSources();
      if (activeSource?._id) await loadHistory(activeSource._id);
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save reading.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/readings/${deleteTarget._id}`);
      setDeleteTarget(null);
      await loadSources();
      if (activeSource?._id) await loadHistory(activeSource._id);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to delete reading.');
    }
  };

  const chartData = [...readings]
    .reverse()
    .map((r) => ({
      date: formatShortDate(r.observedAt),
      value: r.value,
      percentage: r.percentage,
    }));

  const hasPctTrend = chartData.filter((d) => d.percentage !== null && d.percentage !== undefined).length >= 2;

  return (
    <DashboardLayout
      title={t('sources.title')}
      subtitle={t('sources.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.reservoirs') }]}
      actions={
        canEdit && (
          <Button size="sm" variant="water" onClick={() => openAddModal(activeSource)}>
            <Plus className="h-4 w-4" />
            {t('sources.addReading')}
          </Button>
        )
      }
    >
      {thresholds && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-card bg-white border border-line text-xs text-ink-muted">
          <span>
            <strong className="text-ink">{t('sources.thresholdsLabel')}:</strong> {t('status.Normal')} &gt;
            {thresholds.normalMinPct}% · {t('status.Warning')} {thresholds.warningMinPct}–{thresholds.normalMinPct}% ·{' '}
            {t('status.Critical')} &lt;{thresholds.warningMinPct}%
          </span>
          <span className="inline-flex items-center gap-1 text-navy font-medium">
            <ShieldAlert className="h-3.5 w-3.5 text-water-600" />
            {t('sources.refProtection')}
          </span>
        </div>
      )}

      {/* 7 Reservoir Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {sources.map((src) => (
          <div
            key={src._id}
            onClick={() => setActiveSource(src)}
            className={`cursor-pointer rounded-card transition-all ${
              activeSource?._id === src._id ? 'ring-2 ring-water-600 ring-offset-2' : ''
            }`}
          >
            <ReservoirCard source={src} />
          </div>
        ))}
      </div>

      {/* Selected Source Historical Details */}
      {activeSource && (
        <Card>
          <CardHeader
            title={`${activeSource.name} — Historical Observations`}
            subtitle={`${activeSource.region} · ${activeSource.baselineNote}`}
            action={
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                  <MapPin className="h-3.5 w-3.5" />
                  {activeSource.withinMumbai ? 'Within Mumbai' : 'Outside Mumbai'}
                </span>
                {canEdit && (
                  <Button size="sm" variant="water" onClick={() => openAddModal(activeSource)}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Reading
                  </Button>
                )}
              </div>
            }
          />
          <CardBody className="space-y-6">
            {chartData.length >= 2 ? (
              <div className="h-64 w-full border border-line rounded-xl p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      domain={hasPctTrend ? [0, 100] : ['auto', 'auto']}
                      unit={hasPctTrend ? '%' : ''}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey={hasPctTrend ? 'percentage' : 'value'}
                      stroke="#0284C7"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                title="Insufficient dated readings for a trend chart"
                description="Multiple dated observations are required before plotting a historical trend."
              />
            )}

            <div className="overflow-x-auto border border-line rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-line text-ink-muted">
                  <tr>
                    <th className="py-3 px-3 font-semibold">Observed Date</th>
                    <th className="py-3 px-3 font-semibold">Recorded Value</th>
                    <th className="py-3 px-3 font-semibold">Percentage</th>
                    <th className="py-3 px-3 font-semibold">Data Provenance</th>
                    <th className="py-3 px-3 font-semibold">Entered By</th>
                    <th className="py-3 px-3 font-semibold">Remarks</th>
                    {canEdit && <th className="py-3 px-3 font-semibold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {readings.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-medium text-ink">{formatDate(r.observedAt)}</td>
                      <td className="py-3 px-3 font-mono">
                        {Number(r.value).toLocaleString('en-IN')} {r.unit}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {r.percentage !== null && r.percentage !== undefined ? `${r.percentage}%` : 'Unavailable'}
                      </td>
                      <td className="py-3 px-3">
                        <Badge tone={r.isSampleData ? 'warning' : 'info'}>
                          {r.isSampleData ? 'Sample (Demo)' : getDataSourceLabel(r.dataSource)}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-ink-muted">{r.enteredBy?.name || 'System'}</td>
                      <td className="py-3 px-3 text-ink-muted max-w-xs truncate">{r.remarks || '—'}</td>
                      {canEdit && (
                        <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                          <Button size="sm" variant="ghost" onClick={() => openEditModal(r)} aria-label="Edit reading">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteTarget(r)}
                              aria-label="Delete reading"
                              className="text-status-critical hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {!loading && readings.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-ink-muted">
                        No observations recorded for {activeSource.name}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Add / Edit Observation Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingReading ? 'Edit Reservoir Observation' : 'Record New Reservoir Observation'}
        subtitle="Officer and Administrator entries are tagged with user & timestamp audit metadata."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{formError}</div>
          )}

          <Select
            id="reading-source"
            label="Principal Reservoir"
            required
            disabled={Boolean(editingReading)}
            value={form.sourceId}
            onChange={(e) => setForm({ ...form, sourceId: e.target.value })}
          >
            {sources.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.withinMumbai ? 'Within Mumbai' : 'Outside Mumbai'})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="reading-val"
              type="number"
              step="any"
              label="Observed Value"
              required
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              placeholder="e.g. 17200"
            />
            <Input
              id="reading-unit"
              label="Measurement Unit"
              required
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="ML / m / %"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              id="reading-pct"
              type="number"
              step="0.1"
              min="0"
              max="100"
              label="Percentage (Optional)"
              hint="Only if verified"
              value={form.percentage}
              onChange={(e) => setForm({ ...form, percentage: e.target.value })}
              placeholder="0–100"
            />
            <Input
              id="reading-date"
              type="date"
              label="Observation Date"
              required
              value={form.observedAt}
              onChange={(e) => setForm({ ...form, observedAt: e.target.value })}
            />
          </div>

          <Select
            id="reading-src-type"
            label="Data Provenance"
            value={form.dataSource}
            onChange={(e) => setForm({ ...form, dataSource: e.target.value })}
          >
            <option value="manual">Manual Officer Entry</option>
            <option value="imported">Imported Dataset</option>
            <option value="sample">Sample (Demo)</option>
          </Select>

          <Textarea
            id="reading-remarks"
            label="Remarks"
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
            placeholder="Source report reference or field inspection note"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="water" disabled={saving}>
              {saving ? 'Saving...' : editingReading ? 'Update Observation' : 'Save Observation'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Source Observation"
        description="Are you sure you want to delete this erroneous observation? This action will be recorded in the administrator audit log."
        confirmLabel="Delete Reading"
      />
    </DashboardLayout>
  );
}
