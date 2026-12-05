import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Info, Trash2, Pencil } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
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
import { formatDate, getDataSourceLabel } from '../utils/formatters';

export default function QualityPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const canEdit = user?.role === 'officer' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  const [readings, setReadings] = useState([]);
  const [wards, setWards] = useState([]);
  const [ranges, setRanges] = useState(null);
  const [wardFilter, setWardFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    wardCode: 'A',
    samplingLocation: '',
    pH: '',
    turbidity: '',
    tds: '',
    measuredAt: new Date().toISOString().slice(0, 10),
    measurementSource: 'manual_field',
    officerNote: '',
  });
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = useCallback(async () => {
    const [qRes, wRes] = await Promise.all([
      api.get('/quality-readings', {
        params: {
          ...(wardFilter ? { wardCode: wardFilter } : {}),
          ...(statusFilter ? { reviewStatus: statusFilter } : {}),
        },
      }),
      api.get('/wards'),
    ]);
    setReadings(qRes.data.readings || []);
    setRanges(qRes.data.qualityRanges || null);
    setWards(wRes.data.wards || []);
  }, [wardFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      wardCode: wards[0]?.wardCode || 'A',
      samplingLocation: '',
      pH: '',
      turbidity: '',
      tds: '',
      measuredAt: new Date().toISOString().slice(0, 10),
      measurementSource: 'manual_field',
      officerNote: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (r) => {
    setEditing(r);
    setForm({
      wardCode: r.wardCode,
      samplingLocation: r.samplingLocation,
      pH: r.pH ?? '',
      turbidity: r.turbidity ?? '',
      tds: r.tds ?? '',
      measuredAt: new Date(r.measuredAt).toISOString().slice(0, 10),
      measurementSource: r.measurementSource,
      officerNote: r.officerNote || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.wardCode || !form.samplingLocation.trim()) {
      setFormError('Ward and sampling location are required.');
      return;
    }
    try {
      if (editing) {
        await api.put(`/quality-readings/${editing._id}`, form);
      } else {
        await api.post('/quality-readings', form);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save quality observation.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/quality-readings/${deleteTarget._id}`);
    setDeleteTarget(null);
    await loadData();
  };

  return (
    <DashboardLayout
      title={t('quality.title')}
      subtitle={t('quality.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.quality') }]}
      actions={
        canEdit && (
          <Button size="sm" variant="water" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('quality.logCheck')}
          </Button>
        )
      }
    >
      <div className="flex items-start gap-2.5 p-4 rounded-card border border-water-200 bg-water-50 text-xs text-navy">
        <Info className="h-4 w-4 text-water-600 shrink-0 mt-0.5" />
        <div>
          <strong>{t('quality.disclaimerTitle')}:</strong> {t('quality.disclaimerBody')}
          {ranges && ` (pH ${ranges.phMin}–${ranges.phMax}, NTU ≤ ${ranges.turbidityMax}, TDS ≤ ${ranges.tdsMax} mg/L)`}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardBody className="py-3.5 flex flex-wrap items-center gap-3">
          <Select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)} className="w-full sm:w-48" aria-label="Filter by ward">
            <option value="">{t('complaints.allWards')}</option>
            {wards.map((w) => (
              <option key={w._id} value={w.wardCode}>
                {w.wardName}
              </option>
            ))}
          </Select>

          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full sm:w-56" aria-label="Filter by review flag">
            <option value="">{t('quality.allReviewStates')}</option>
            <option value="Within configured range">{t('status.Within configured range')}</option>
            <option value="Review required">{t('status.Review required')}</option>
            <option value="Data unavailable">{t('status.Data unavailable')}</option>
          </Select>
        </CardBody>
      </Card>

      {/* Observations Table */}
      <Card>
        <CardHeader title={t('quality.tableTitle')} />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-line text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Ward &amp; Sampling Location</th>
                <th className="py-3 px-4 font-semibold">pH</th>
                <th className="py-3 px-4 font-semibold">Turbidity (NTU)</th>
                <th className="py-3 px-4 font-semibold">TDS (mg/L)</th>
                <th className="py-3 px-4 font-semibold">Flag Status</th>
                <th className="py-3 px-4 font-semibold">Source &amp; Note</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {readings.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium whitespace-nowrap">{formatDate(r.measuredAt)}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-ink">Ward {r.wardCode}</div>
                    <div className="text-ink-muted">{r.samplingLocation}</div>
                  </td>
                  <td className="py-3 px-4 font-mono">{r.pH ?? '—'}</td>
                  <td className="py-3 px-4 font-mono">{r.turbidity ?? '—'}</td>
                  <td className="py-3 px-4 font-mono">{r.tds ?? '—'}</td>
                  <td className="py-3 px-4">
                    <Badge status={r.reviewStatus} />
                    {r.flagReasons?.length > 0 && (
                      <div className="text-[11px] text-amber-700 mt-1">{r.flagReasons.join('; ')}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 max-w-xs">
                    <div className="text-ink font-medium">{getDataSourceLabel(r.measurementSource)}</div>
                    <div className="text-ink-muted truncate">{r.officerNote || '—'}</div>
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(r)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {isAdmin && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-status-critical hover:bg-red-50"
                          onClick={() => setDeleteTarget(r)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {readings.length === 0 && (
            <div className="p-6">
              <EmptyState title="No quality observations match the selected filter" />
            </div>
          )}
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Quality Observation' : 'Log Water Quality Observation'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{formError}</div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="BMC Ward"
              required
              value={form.wardCode}
              onChange={(e) => setForm({ ...form, wardCode: e.target.value })}
            >
              {wards.map((w) => (
                <option key={w._id} value={w.wardCode}>
                  {w.wardName}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              label="Inspection Date"
              required
              value={form.measuredAt}
              onChange={(e) => setForm({ ...form, measuredAt: e.target.value })}
            />
          </div>

          <Input
            label="Sampling Location / Standpost"
            required
            value={form.samplingLocation}
            onChange={(e) => setForm({ ...form, samplingLocation: e.target.value })}
            placeholder="e.g., Dadar TT Public Standpost"
          />

          <div className="grid grid-cols-3 gap-3">
            <Input
              type="number"
              step="0.1"
              min="0"
              max="14"
              label="pH"
              value={form.pH}
              onChange={(e) => setForm({ ...form, pH: e.target.value })}
              placeholder="6.5–8.5"
            />
            <Input
              type="number"
              step="0.1"
              min="0"
              label="Turbidity (NTU)"
              value={form.turbidity}
              onChange={(e) => setForm({ ...form, turbidity: e.target.value })}
              placeholder="e.g. 1.8"
            />
            <Input
              type="number"
              step="1"
              min="0"
              label="TDS (mg/L)"
              value={form.tds}
              onChange={(e) => setForm({ ...form, tds: e.target.value })}
              placeholder="e.g. 120"
            />
          </div>

          <Select
            label="Measurement Source"
            value={form.measurementSource}
            onChange={(e) => setForm({ ...form, measurementSource: e.target.value })}
          >
            <option value="manual_field">Manual Field Check</option>
            <option value="manual_lab">Manual Lab Entry</option>
            <option value="sample">Sample (Demo)</option>
          </Select>

          <Textarea
            label="Explanatory Note"
            value={form.officerNote}
            onChange={(e) => setForm({ ...form, officerNote: e.target.value })}
            placeholder="Context for reading or follow-up flushing action..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="water">
              {editing ? 'Update Observation' : 'Save Observation'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Quality Observation"
        description="Remove this quality observation from the database?"
        confirmLabel="Delete"
      />
    </DashboardLayout>
  );
}
