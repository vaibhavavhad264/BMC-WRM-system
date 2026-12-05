import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlusCircle, Search, Eye, ClipboardEdit, Clock } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import {
  Badge,
  Button,
  Card,
  CardBody,
  Drawer,
  EmptyState,
  Input,
  Select,
  Textarea,
} from '../components/ui';
import { COMPLAINT_CATEGORIES, formatDate, getCategoryLabel } from '../utils/formatters';

const NEXT_STATUSES = {
  Submitted: ['Verified', 'Rejected'],
  Verified: ['In Progress', 'Rejected'],
  'In Progress': ['Resolved', 'Rejected'],
  Resolved: [],
  Rejected: [],
};

export default function ComplaintsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const isStaff = user?.role === 'officer' || user?.role === 'admin';

  const [complaints, setComplaints] = useState([]);
  const [wards, setWards] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [scope, setScope] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Officer quick inspection drawer
  const [drawerComplaint, setDrawerComplaint] = useState(null);
  const [nextStatus, setNextStatus] = useState('');
  const [note, setNote] = useState('');
  const [officerNotes, setOfficerNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [saving, setSaving] = useState(false);
  const [drawerError, setDrawerError] = useState('');

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (wardFilter) params.wardCode = wardFilter;
      if (statusFilter) params.status = statusFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (search.trim()) params.search = search.trim();
      if (user?.role === 'officer' && scope === 'assigned') params.scope = 'assigned';

      const res = await api.get('/complaints', { params });
      setComplaints(res.data.complaints || []);
      setPage(1);
    } finally {
      setLoading(false);
    }
  }, [wardFilter, statusFilter, categoryFilter, search, scope, user?.role]);

  useEffect(() => {
    api.get('/wards').then((res) => setWards(res.data.wards || []));
    if (isStaff) {
      api.get('/admin/officers').then((res) => setOfficers(res.data.officers || [])).catch(() => {});
    }
  }, [isStaff]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const openInspectDrawer = (c) => {
    setDrawerComplaint(c);
    setNextStatus('');
    setNote('');
    setOfficerNotes(c.officerNotes || '');
    setRejectionReason(c.rejectionReason || '');
    setAssignedTo(c.assignedTo?._id || '');
    setDrawerError('');
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!drawerComplaint) return;
    setDrawerError('');
    if (nextStatus === 'Rejected' && !rejectionReason.trim()) {
      setDrawerError('A rejection reason is required when marking a complaint as Rejected.');
      return;
    }
    setSaving(true);
    try {
      await api.put(`/complaints/${drawerComplaint._id}/status`, {
        status: nextStatus || undefined,
        note,
        officerNotes,
        rejectionReason: nextStatus === 'Rejected' ? rejectionReason : undefined,
        assignedTo: assignedTo || null,
      });
      setDrawerComplaint(null);
      await loadComplaints();
    } catch (err) {
      setDrawerError(err.response?.data?.message || 'Failed to update complaint.');
    } finally {
      setSaving(false);
    }
  };

  const pagedComplaints = useMemo(() => {
    const start = (page - 1) * pageSize;
    return complaints.slice(start, start + pageSize);
  }, [complaints, page]);

  const totalPages = Math.max(1, Math.ceil(complaints.length / pageSize));

  const isOverdue = (c) => {
    if (['Resolved', 'Rejected'].includes(c.status)) return false;
    return (Date.now() - new Date(c.createdAt).getTime()) / (1000 * 60 * 60 * 24) > 7;
  };

  return (
    <DashboardLayout
      title={user?.role === 'citizen' ? t('complaints.myTitle') : t('complaints.queueTitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.myComplaints') }]}
      actions={
        user?.role === 'citizen' && (
          <Link to="/complaints/new">
            <Button size="sm" variant="water">
              <PlusCircle className="h-4 w-4" />
              {t('nav.reportIssue')}
            </Button>
          </Link>
        )
      }
    >
      {/* Filters Bar */}
      <Card>
        <CardBody className="py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2 min-w-0">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <input
              type="text"
              placeholder={t('complaints.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 rounded-control border border-line pl-9 pr-3 text-sm focus:border-water-600 focus:outline-none focus:ring-2 focus:ring-water-600/20"
            />
          </div>

          <Select className="min-w-0" value={wardFilter} onChange={(e) => setWardFilter(e.target.value)} aria-label="Filter by ward">
            <option value="">{t('complaints.allWards')}</option>
            {wards.map((w) => (
              <option key={w._id} value={w.wardCode}>
                {w.wardName}
              </option>
            ))}
          </Select>

          <Select className="min-w-0" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
            <option value="">{t('complaints.allCategories')}</option>
            {Object.keys(COMPLAINT_CATEGORIES).map((k) => (
              <option key={k} value={k}>
                {t(`categories.${k}`)}
              </option>
            ))}
          </Select>

          <Select className="min-w-0" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="">{t('complaints.allStatuses')}</option>
            {['Submitted', 'Verified', 'In Progress', 'Resolved', 'Rejected'].map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </Select>

          {user?.role === 'officer' && (
            <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium text-ink-muted">{t('complaints.officerScope')}:</span>
              <Button size="sm" variant={scope === 'all' ? 'primary' : 'secondary'} onClick={() => setScope('all')}>
                {t('complaints.allComplaints')}
              </Button>
              <Button
                size="sm"
                variant={scope === 'assigned' ? 'primary' : 'secondary'}
                onClick={() => setScope('assigned')}
              >
                {t('complaints.myScope')}
              </Button>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Complaints List (Mobile Cards + Desktop Table) */}
      <Card>
        {/* Mobile card layout */}
        <div className="md:hidden divide-y divide-line">
          {pagedComplaints.map((c) => (
            <div key={c._id} className="p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-navy">{c.complaintCode}</span>
                <Badge status={c.status} />
              </div>
              <div className="font-semibold text-ink">{getCategoryLabel(c.category)}</div>
              <div className="text-ink-muted">
                Ward {c.wardCode} ({c.adminZoneCode}) · {c.locality}
              </div>
              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>{formatDate(c.createdAt)}</span>
                {isOverdue(c) && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    <Clock className="h-3 w-3" /> Open &gt;7 days
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Link to={`/complaints/${c._id}`} className="flex-1">
                  <Button size="sm" variant="secondary" className="w-full">
                    <Eye className="h-3.5 w-3.5" />
                    {t('common.details')}
                  </Button>
                </Link>
                {isStaff && (
                  <Button size="sm" variant="water" className="flex-1" onClick={() => openInspectDrawer(c)}>
                    <ClipboardEdit className="h-3.5 w-3.5" />
                    {t('common.update')}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-line text-ink-muted">
              <tr>
                <th className="py-3 px-3 font-semibold">Complaint ID</th>
                <th className="py-3 px-3 font-semibold">Ward / Zone</th>
                <th className="py-3 px-3 font-semibold">Category &amp; Locality</th>
                <th className="py-3 px-3 font-semibold">Submitted</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                {isStaff && <th className="py-3 px-3 font-semibold">Officer</th>}
                <th className="py-3 px-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pagedComplaints.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-mono font-semibold text-navy">{c.complaintCode}</div>
                    {isOverdue(c) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 mt-0.5">
                        <Clock className="h-3 w-3" /> Open &gt;7d
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-semibold text-ink">Ward {c.wardCode}</div>
                    <div className="text-[11px] text-ink-muted">{c.adminZoneCode}</div>
                  </td>
                  <td className="py-3 px-3 max-w-[210px]">
                    <div className="font-medium text-ink truncate" title={getCategoryLabel(c.category)}>
                      {getCategoryLabel(c.category)}
                    </div>
                    <div className="text-ink-muted truncate" title={c.locality}>
                      {c.locality}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-ink-muted whitespace-nowrap">{formatDate(c.createdAt)}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <Badge status={c.status} />
                  </td>
                  {isStaff && (
                    <td className="py-3 px-3 text-ink-muted max-w-[140px] truncate" title={c.assignedTo?.name || 'Unassigned'}>
                      {c.assignedTo?.name ? c.assignedTo.name.split('(')[0].trim() : <span className="italic">Unassigned</span>}
                    </td>
                  )}
                  <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                    <Link to={`/complaints/${c._id}`}>
                      <Button size="sm" variant="secondary">
                        <Eye className="h-3.5 w-3.5" />
                        {t('common.details')}
                      </Button>
                    </Link>
                    {isStaff && (
                      <Button size="sm" variant="water" onClick={() => openInspectDrawer(c)}>
                        <ClipboardEdit className="h-3.5 w-3.5" />
                        {t('common.update')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && complaints.length === 0 && (
            <div className="p-6">
              <EmptyState
                title="No matching complaints found"
                description={
                  user?.role === 'citizen'
                    ? 'You have not submitted any complaints matching these filters.'
                    : 'Adjust your ward, category, or status filters.'
                }
                action={
                  user?.role === 'citizen' && (
                    <Link to="/complaints/new">
                      <Button variant="water" size="sm">
                        Submit First Complaint
                      </Button>
                    </Link>
                  )
                }
              />
            </div>
          )}
        </div>

        {/* Pagination */}
        {complaints.length > pageSize && (
          <div className="px-4 py-3 border-t border-line flex items-center justify-between text-xs text-ink-muted">
            <span>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, complaints.length)} of{' '}
              {complaints.length}
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Officer Inspection & Status Update Drawer */}
      <Drawer
        open={Boolean(drawerComplaint)}
        onClose={() => setDrawerComplaint(null)}
        title={drawerComplaint ? `Inspect ${drawerComplaint.complaintCode}` : 'Inspect Complaint'}
        subtitle={
          drawerComplaint ? `Ward ${drawerComplaint.wardCode} · ${drawerComplaint.locality}` : ''
        }
      >
        {drawerComplaint && (
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            {drawerError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{drawerError}</div>
            )}

            <div className="p-3.5 rounded-xl bg-slate-50 border border-line space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-navy">{getCategoryLabel(drawerComplaint.category)}</span>
                <Badge status={drawerComplaint.status} />
              </div>
              <p className="text-ink-muted leading-relaxed">{drawerComplaint.description}</p>
            </div>

            <Select
              id="drawer-assign"
              label="Assigned Water Dept. Officer"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
            >
              <option value="">Unassigned (auto-assigns to you on update)</option>
              {officers.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.name} ({o.role})
                </option>
              ))}
            </Select>

            <Select
              id="drawer-status"
              label="Transition Status"
              hint={`Current: ${drawerComplaint.status}`}
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
            >
              <option value="">Keep current status ({drawerComplaint.status})</option>
              {(NEXT_STATUSES[drawerComplaint.status] || []).map((st) => (
                <option key={st} value={st}>
                  Move to {st}
                </option>
              ))}
            </Select>

            {nextStatus === 'Rejected' && (
              <Textarea
                id="drawer-reject"
                label="Rejection Reason"
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain why this report is marked duplicate or invalid..."
              />
            )}

            <Input
              id="drawer-audit-note"
              label="Status Transition Note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Short summary for citizen timeline..."
            />

            <Textarea
              id="drawer-officer-notes"
              label="Officer Inspection Notes"
              rows={3}
              value={officerNotes}
              onChange={(e) => setOfficerNotes(e.target.value)}
              placeholder="Field observations, valve readings, or repair instructions..."
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDrawerComplaint(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="water" disabled={saving}>
                {saving ? 'Updating...' : 'Save Inspection Update'}
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    </DashboardLayout>
  );
}
