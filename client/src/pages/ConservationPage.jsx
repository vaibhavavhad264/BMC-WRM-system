import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, Sprout } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import {
  Badge,
  Button,
  Card,
  CardBody,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  Select,
  Textarea,
} from '../components/ui';

export default function ConservationPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const isAdmin = user?.role === 'admin';

  const [tips, setTips] = useState([]);
  const [catFilter, setCatFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Household',
    summary: '',
    body: '',
    active: true,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadTips = useCallback(async () => {
    const res = await api.get('/conservation-tips', {
      params: {
        ...(isAdmin ? { all: 'true' } : {}),
        ...(catFilter ? { category: catFilter } : {}),
      },
    });
    setTips(res.data.tips || []);
  }, [isAdmin, catFilter]);

  useEffect(() => {
    loadTips();
  }, [loadTips]);

  const openNew = () => {
    setEditing(null);
    setForm({ title: '', category: 'Household', summary: '', body: '', active: true });
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      title: t.title,
      category: t.category,
      summary: t.summary,
      body: t.body,
      active: t.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (editing) {
      await api.put(`/conservation-tips/${editing._id}`, form);
    } else {
      await api.post('/conservation-tips', form);
    }
    setModalOpen(false);
    await loadTips();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/conservation-tips/${deleteTarget._id}`);
    setDeleteTarget(null);
    await loadTips();
  };

  return (
    <DashboardLayout
      title={t('conservation.title')}
      subtitle={t('conservation.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.conservation') }]}
      actions={
        isAdmin && (
          <Button size="sm" variant="water" onClick={openNew}>
            <Plus className="h-4 w-4" />
            {t('conservation.addTip')}
          </Button>
        )
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {['', 'Household', 'Housing Society', 'Leak Prevention', 'Rainwater Harvesting'].map((cat) => (
          <Button
            key={cat || 'all'}
            size="sm"
            variant={catFilter === cat ? 'primary' : 'secondary'}
            onClick={() => setCatFilter(cat)}
          >
            {cat || t('conservation.allCategories')}
          </Button>
        ))}
      </div>

      {tips.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {tips.map((tip) => (
            <Card key={tip._id}>
              <CardBody className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{tip.category}</Badge>
                    {!tip.active && <Badge tone="muted">Inactive</Badge>}
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(tip)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-status-critical"
                        onClick={() => setDeleteTarget(tip)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                <h3 className="font-display text-base font-bold text-navy">{tip.title}</h3>
                <p className="text-xs font-medium text-teal-700">{tip.summary}</p>
                <p className="text-xs text-ink-muted leading-relaxed">{tip.body}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={Sprout} title="No conservation tips found" />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Conservation Tip' : 'Add Water Conservation Tip'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Select
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="Household">Household</option>
            <option value="Housing Society">Housing Society</option>
            <option value="Leak Prevention">Leak Prevention</option>
            <option value="Rainwater Harvesting">Rainwater Harvesting</option>
          </Select>
          <Input
            label="Short Summary"
            required
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
          <Textarea
            label="Detailed Guidance"
            required
            rows={4}
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
          <label className="inline-flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            Visible to citizens and public visitors
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="water">
              Save Tip
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Conservation Tip"
        description="Remove this water conservation tip?"
        confirmLabel="Delete"
      />
    </DashboardLayout>
  );
}
