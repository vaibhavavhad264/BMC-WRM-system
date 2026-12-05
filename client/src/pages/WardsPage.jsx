import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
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
import { getDataSourceLabel } from '../utils/formatters';

export default function WardsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const canEdit = user?.role === 'officer' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [records, setRecords] = useState([]);
  const [zoneFilter, setZoneFilter] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [metricFilter, setMetricFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    wardCode: 'A',
    period: '2026-11',
    metricType: 'supply',
    quantity: '',
    unit: 'MLD',
    dataSource: 'manual',
    notes: '',
  });
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = useCallback(async () => {
    const [zRes, wRes, rRes] = await Promise.all([
      api.get('/zones'),
      api.get('/wards'),
      api.get('/ward-records', {
        params: {
          ...(zoneFilter ? { adminZoneCode: zoneFilter } : {}),
          ...(wardFilter ? { wardCode: wardFilter } : {}),
          ...(metricFilter ? { metricType: metricFilter } : {}),
        },
      }),
    ]);
    setZones(zRes.data.zones || []);
    setWards(wRes.data.wards || []);
    setRecords(rRes.data.records || []);
  }, [zoneFilter, wardFilter, metricFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Build 24-ward coverage summary (showing "Data unavailable" rather than fabricating estimates)
  const wardCoverage = useMemo(() => {
    const filteredWards = wards.filter(
      (w) => (!zoneFilter || w.adminZoneCode === zoneFilter) && (!wardFilter || w.wardCode === wardFilter)
    );
    return filteredWards.map((w) => {
      const wardRecs = records.filter((r) => r.wardCode === w.wardCode);
      return { ...w, latest: wardRecs[0] || null, count: wardRecs.length };
    });
  }, [wards, records, zoneFilter, wardFilter]);

  const chartData = useMemo(() => {
    return wardCoverage
      .filter((w) => w.latest)
      .map((w) => ({
        wardCode: w.wardCode,
        quantity: w.latest.quantity,
        unit: w.latest.unit,
      }));
  }, [wardCoverage]);

  const openNew = () => {
    setEditing(null);
    setForm({
      wardCode: wards[0]?.wardCode || 'A',
      period: new Date().toISOString().slice(0, 7),
      metricType: 'supply',
      quantity: '',
      unit: 'MLD',
      dataSource: 'manual',
      notes: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (rec) => {
    setEditing(rec);
    setForm({
      wardCode: rec.wardCode,
      period: rec.period,
      metricType: rec.metricType,
      quantity: String(rec.quantity),
      unit: rec.unit,
      dataSource: rec.dataSource,
      notes: rec.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.wardCode || !form.period || form.quantity === '') {
      setFormError('Ward, reporting period, and quantity are required.');
      return;
    }
    try {
      if (editing) {
        await api.put(`/ward-records/${editing._id}`, {
          period: form.period,
          metricType: form.metricType,
          quantity: Number(form.quantity),
          unit: form.unit,
          dataSource: form.dataSource,
          notes: form.notes,
        });
      } else {
        await api.post('/ward-records', {
          ...form,
          quantity: Number(form.quantity),
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save ward record.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/ward-records/${deleteTarget._id}`);
    setDeleteTarget(null);
    await loadData();
  };

  return (
    <DashboardLayout
      title={t('wards.title')}
      subtitle={t('wards.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.wards') }]}
      actions={
        canEdit && (
          <Button size="sm" variant="water" onClick={openNew}>
            <Plus className="h-4 w-4" />
            {t('wards.addRecord')}
          </Button>
        )
      }
    >
      <Card>
        <CardBody className="py-4 flex flex-wrap items-center gap-3">
          <Select
            value={zoneFilter}
            onChange={(e) => {
              setZoneFilter(e.target.value);
              setWardFilter('');
            }}
            className="w-full sm:w-56"
            aria-label="Filter by zone"
          >
            <option value="">{t('dashboard.allZones')}</option>
            {zones.map((z) => (
              <option key={z._id} value={z.zoneCode}>
                {z.zoneName}
              </option>
            ))}
          </Select>

          <Select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)} className="w-full sm:w-48" aria-label="Filter by ward">
            <option value="">{t('dashboard.allWards')}</option>
            {wards
              .filter((w) => !zoneFilter || w.adminZoneCode === zoneFilter)
              .map((w) => (
                <option key={w._id} value={w.wardCode}>
                  {w.wardName}
                </option>
              ))}
          </Select>

          <Select value={metricFilter} onChange={(e) => setMetricFilter(e.target.value)} className="w-full sm:w-48" aria-label="Filter by metric">
            <option value="">{t('wards.allMetrics')}</option>
            <option value="supply">{t('wards.supplyOnly')}</option>
            <option value="consumption">{t('wards.consumptionOnly')}</option>
          </Select>
        </CardBody>
      </Card>

      {/* Bar chart of wards WITH data */}
      <Card>
        <CardHeader title={t('wards.chartTitle')} subtitle={t('wards.chartSub')} />
        <CardBody>
          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="wardCode" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit=" MLD" />
                  <Tooltip formatter={(val) => [`${val} MLD`, 'Recorded Quantity']} />
                  <Bar dataKey="quantity" fill="#0284C7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Data unavailable for selected filter"
              description="No periodic supply or consumption records match the current selection."
            />
          )}
        </CardBody>
      </Card>

      {/* 24-Ward Status Coverage */}
      <Card>
        <CardHeader
          title="24-Ward Reference Coverage"
          subtitle="Wards without entries explicitly display 'Data unavailable'"
        />
        <CardBody>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {wardCoverage.map((w) => (
              <div key={w._id} className="p-3.5 rounded-xl border border-line bg-slate-50/50 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-navy">{w.wardName}</span>
                  <span className="font-mono text-[11px] text-ink-muted">{w.adminZoneCode}</span>
                </div>
                <div className="text-ink-muted truncate" title={w.localities}>
                  {w.localities}
                </div>
                {w.latest ? (
                  <div className="pt-1 flex items-center justify-between border-t border-line">
                    <span className="font-mono font-semibold text-water-700">
                      {w.latest.quantity} {w.latest.unit}
                    </span>
                    <span className="text-[11px] text-ink-muted">{w.latest.period}</span>
                  </div>
                ) : (
                  <div className="pt-1 border-t border-line">
                    <Badge status="Data unavailable" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Detailed Records Table */}
      <Card>
        <CardHeader title="Periodic Ward Records Log" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-line text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-semibold">Ward / Zone</th>
                <th className="py-3 px-4 font-semibold">Period</th>
                <th className="py-3 px-4 font-semibold">Metric</th>
                <th className="py-3 px-4 font-semibold">Quantity</th>
                <th className="py-3 px-4 font-semibold">Provenance</th>
                <th className="py-3 px-4 font-semibold">Notes</th>
                {canEdit && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {records.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-ink">
                    Ward {r.wardCode} <span className="text-ink-muted font-normal">({r.adminZoneCode})</span>
                  </td>
                  <td className="py-3 px-4 font-mono">{r.period}</td>
                  <td className="py-3 px-4 capitalize">{r.metricType}</td>
                  <td className="py-3 px-4 font-mono font-semibold text-navy">
                    {r.quantity} {r.unit}
                  </td>
                  <td className="py-3 px-4">
                    <Badge tone={r.isSampleData ? 'warning' : 'info'}>
                      {r.isSampleData ? 'Sample' : getDataSourceLabel(r.dataSource)}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-ink-muted max-w-xs truncate">{r.notes || '—'}</td>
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
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Ward Water Record' : 'Add Ward Supply / Consumption Record'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{formError}</div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="BMC Ward"
              required
              disabled={Boolean(editing)}
              value={form.wardCode}
              onChange={(e) => setForm({ ...form, wardCode: e.target.value })}
            >
              {wards.map((w) => (
                <option key={w._id} value={w.wardCode}>
                  {w.wardName} ({w.adminZoneCode})
                </option>
              ))}
            </Select>
            <Input
              label="Period (YYYY-MM)"
              required
              value={form.period}
              onChange={(e) => setForm({ ...form, period: e.target.value })}
              placeholder="2026-11"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Metric Type"
              value={form.metricType}
              onChange={(e) => setForm({ ...form, metricType: e.target.value })}
            >
              <option value="supply">Supply</option>
              <option value="consumption">Consumption</option>
            </Select>
            <Input
              type="number"
              step="any"
              label="Quantity"
              required
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            />
            <Input
              label="Unit"
              required
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            />
          </div>

          <Select
            label="Data Provenance"
            value={form.dataSource}
            onChange={(e) => setForm({ ...form, dataSource: e.target.value })}
          >
            <option value="manual">Manual Officer Entry</option>
            <option value="imported">Imported Dataset</option>
            <option value="sample">Sample (Demo)</option>
          </Select>

          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="water">
              {editing ? 'Update Record' : 'Save Record'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Ward Record"
        description="Delete this ward supply/consumption record? This action is audited."
        confirmLabel="Delete"
      />
    </DashboardLayout>
  );
}
