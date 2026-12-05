import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Users, Map, Sliders, History, Plus, Save, PlugZap } from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Input,
  Modal,
  Select,
  Textarea,
} from '../components/ui';
import { formatDate } from '../utils/formatters';

export default function AdminPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);
  const [config, setConfig] = useState(null);
  const [logs, setLogs] = useState([]);
  const [saveMessage, setSaveMessage] = useState('');

  // Create user modal
  const [userModal, setUserModal] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'officer' });
  const [userError, setUserError] = useState('');

  const loadAll = useCallback(async () => {
    const [uRes, zRes, wRes, cRes, lRes] = await Promise.all([
      api.get('/admin/users'),
      api.get('/zones'),
      api.get('/wards'),
      api.get('/config'),
      api.get('/admin/audit-logs'),
    ]);
    setUsers(uRes.data.users || []);
    setZones(zRes.data.zones || []);
    setWards(wRes.data.wards || []);
    setConfig(cRes.data.config || null);
    setLogs(lRes.data.logs || []);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setUserError('');
    try {
      await api.post('/admin/users', newUser);
      setUserModal(false);
      setNewUser({ name: '', email: '', password: '', role: 'officer' });
      await loadAll();
    } catch (err) {
      setUserError(err.response?.data?.message || 'Failed to create user.');
    }
  };

  const handleToggleUser = async (u) => {
    try {
      await api.put(`/admin/users/${u._id}`, { active: !u.active });
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update user.');
    }
  };

  const handleRoleChange = async (u, role) => {
    await api.put(`/admin/users/${u._id}`, { role });
    await loadAll();
  };

  const handleWardZoneChange = async (ward, adminZoneCode) => {
    await api.put(`/wards/${ward._id}`, { adminZoneCode });
    setSaveMessage(`Updated Ward ${ward.wardCode} mapping to ${adminZoneCode}`);
    await loadAll();
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaveMessage('');
    await api.put('/config', config);
    setSaveMessage('Prototype threshold rules and SLA settings saved.');
    await loadAll();
  };

  return (
    <DashboardLayout
      title={t('admin.title')}
      subtitle={t('admin.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.admin') }]}
      actions={
        <Link to="/admin/integrations">
          <Button size="sm" variant="water">
            <PlugZap className="h-4 w-4" />
            {t('nav.integrations')}
          </Button>
        </Link>
      }
    >
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'users', label: t('admin.tabs.users'), icon: Users },
          { key: 'mapping', label: t('admin.tabs.mapping'), icon: Map },
          { key: 'thresholds', label: t('admin.tabs.thresholds'), icon: Sliders },
          { key: 'audit', label: t('admin.tabs.audit'), icon: History },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.key}
              size="sm"
              variant={tab === item.key ? 'primary' : 'secondary'}
              onClick={() => {
                setTab(item.key);
                setSaveMessage('');
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Button>
          );
        })}
      </div>

      {saveMessage && (
        <div className="p-3 rounded-card border border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
          {saveMessage}
        </div>
      )}

      {/* TAB 1: Users & Roles */}
      {tab === 'users' && (
        <Card>
          <CardHeader
            title="Registered Users & Officer Accounts"
            subtitle="Provision officer/admin accounts or manage access"
            action={
              <Button size="sm" variant="water" onClick={() => setUserModal(true)}>
                <Plus className="h-4 w-4" />
                Provision Account
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-line text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-ink">{u.name}</td>
                    <td className="py-3 px-4 font-mono text-ink-muted">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                        className="h-8 rounded-lg border border-line bg-white px-2 text-xs"
                        aria-label={`Role for ${u.name}`}
                      >
                        <option value="citizen">citizen</option>
                        <option value="officer">officer</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <Badge tone={u.active ? 'normal' : 'rejected'}>{u.active ? 'Active' : 'Inactive'}</Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button size="sm" variant="secondary" onClick={() => handleToggleUser(u)}>
                        {u.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 2: Configurable Zone-Ward Mapping */}
      {tab === 'mapping' && (
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Configurable BMC Administrative Zone Reference"
              subtitle="Civic administrative groupings only — kept distinct from BMC hydraulic engineering zones"
            />
            <CardBody className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {zones.map((z) => (
                <div key={z._id} className="p-3.5 rounded-xl border border-line bg-slate-50/60 text-xs space-y-1">
                  <div className="font-display font-bold text-navy">{z.zoneName}</div>
                  <div className="font-mono text-water-700">Wards: {(z.wardCodes || []).join(', ')}</div>
                  <p className="text-[11px] text-ink-muted">{z.notes}</p>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="24 BMC Wards — Configurable Zone Assignment" />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-line text-ink-muted">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Ward</th>
                    <th className="py-2.5 px-4 font-semibold">Representative Localities</th>
                    <th className="py-2.5 px-4 font-semibold">Assigned Administrative Zone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {wards.map((w) => (
                    <tr key={w._id}>
                      <td className="py-2.5 px-4 font-display font-bold text-navy">{w.wardName}</td>
                      <td className="py-2.5 px-4 text-ink-muted">{w.localities}</td>
                      <td className="py-2.5 px-4">
                        <select
                          value={w.adminZoneCode}
                          onChange={(e) => handleWardZoneChange(w, e.target.value)}
                          className="h-8 rounded-lg border border-line bg-white px-2 text-xs"
                          aria-label={`Zone for ${w.wardName}`}
                        >
                          {zones.map((z) => (
                            <option key={z._id} value={z.zoneCode}>
                              {z.zoneName}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: Threshold & SLA Rules */}
      {tab === 'thresholds' && config && (
        <Card>
          <CardHeader
            title="Threshold & Risk Rules"
            subtitle="Administrator-editable monitoring rules and rainfall advisory threshold"
          />
          <CardBody>
            <form onSubmit={handleSaveConfig} className="max-w-2xl space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  type="number"
                  label="Normal Reservoir Min (%)"
                  value={config.sourceNormalMinPct}
                  onChange={(e) => setConfig({ ...config, sourceNormalMinPct: Number(e.target.value) })}
                />
                <Input
                  type="number"
                  label="Warning Reservoir Min (%)"
                  hint="Below this = Critical"
                  value={config.sourceWarningMinPct}
                  onChange={(e) => setConfig({ ...config, sourceWarningMinPct: Number(e.target.value) })}
                />
                <Input
                  type="number"
                  label="Stale Reading Threshold (Days)"
                  value={config.staleReadingDays}
                  onChange={(e) => setConfig({ ...config, staleReadingDays: Number(e.target.value) })}
                />
                <Input
                  type="number"
                  label="Complaint SLA Alert (Days)"
                  value={config.complaintSlaDays}
                  onChange={(e) => setConfig({ ...config, complaintSlaDays: Number(e.target.value) })}
                />
                <Input
                  type="number"
                  label="Heavy Rainfall Alert Threshold (mm/day)"
                  value={config.heavyRainfallThresholdMm ?? 50}
                  onChange={(e) => setConfig({ ...config, heavyRainfallThresholdMm: Number(e.target.value) })}
                />
              </div>

              <div className="pt-2 border-t border-line">
                <div className="text-xs font-semibold text-navy mb-3">Water Quality Reference Bounds</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Input
                    type="number"
                    step="0.1"
                    label="pH Min"
                    value={config.qualityRanges?.phMin}
                    onChange={(e) =>
                      setConfig({ ...config, qualityRanges: { ...config.qualityRanges, phMin: Number(e.target.value) } })
                    }
                  />
                  <Input
                    type="number"
                    step="0.1"
                    label="pH Max"
                    value={config.qualityRanges?.phMax}
                    onChange={(e) =>
                      setConfig({ ...config, qualityRanges: { ...config.qualityRanges, phMax: Number(e.target.value) } })
                    }
                  />
                  <Input
                    type="number"
                    step="0.1"
                    label="Turbidity Max (NTU)"
                    value={config.qualityRanges?.turbidityMax}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        qualityRanges: { ...config.qualityRanges, turbidityMax: Number(e.target.value) },
                      })
                    }
                  />
                  <Input
                    type="number"
                    label="TDS Max (mg/L)"
                    value={config.qualityRanges?.tdsMax}
                    onChange={(e) =>
                      setConfig({ ...config, qualityRanges: { ...config.qualityRanges, tdsMax: Number(e.target.value) } })
                    }
                  />
                </div>
              </div>

              <Textarea
                label="Rainfall / Inflow Context Note"
                value={config.rainfallSummaryNote}
                onChange={(e) => setConfig({ ...config, rainfallSummaryNote: e.target.value })}
              />

              <Button type="submit" variant="primary">
                <Save className="h-4 w-4" />
                Save Threshold Rules
              </Button>
            </form>
          </CardBody>
        </Card>
      )}

      {/* TAB 4: Audit Logs */}
      {tab === 'audit' && (
        <Card>
          <CardHeader title="System Change Audit Log" subtitle="Tracks CRUD operations, status changes, and config updates" />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-line text-ink-muted">
                <tr>
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                  <th className="py-3 px-4 font-semibold">Action</th>
                  <th className="py-3 px-4 font-semibold">Summary</th>
                  <th className="py-3 px-4 font-semibold">Performed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((l) => (
                  <tr key={l._id}>
                    <td className="py-3 px-4 text-ink-muted whitespace-nowrap">{formatDate(l.createdAt, true)}</td>
                    <td className="py-3 px-4 font-mono text-navy">{l.action}</td>
                    <td className="py-3 px-4 text-ink">{l.summary}</td>
                    <td className="py-3 px-4 text-ink-muted">
                      {l.performedBy?.name || 'System'} ({l.performedByRole})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Provision User Modal */}
      <Modal open={userModal} onClose={() => setUserModal(false)} title="Provision Staff or User Account">
        <form onSubmit={handleCreateUser} className="space-y-4">
          {userError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{userError}</div>
          )}
          <Input
            label="Full Name"
            required
            value={newUser.name}
            onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
          />
          <Input
            type="email"
            label="Email Address"
            required
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
          />
          <Input
            type="password"
            label="Initial Password"
            required
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
          />
          <Select
            label="Assigned Role"
            value={newUser.role}
            onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
          >
            <option value="officer">Water Department Officer</option>
            <option value="admin">Administrator</option>
            <option value="citizen">Citizen</option>
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setUserModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="water">
              Create Account
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
