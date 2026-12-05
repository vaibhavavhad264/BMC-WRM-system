import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, BellRing } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import RiskIndicatorCard from '../components/RiskIndicatorCard';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Select } from '../components/ui';
import { formatDate } from '../utils/formatters';

export default function AlertsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const canAck = user?.role === 'officer' || user?.role === 'admin';

  const [alerts, setAlerts] = useState([]);
  const [risk, setRisk] = useState(null);
  const [statusFilter, setStatusFilter] = useState('active');
  const [typeFilter, setTypeFilter] = useState('');

  const loadAlerts = useCallback(async () => {
    const res = await api.get('/alerts', {
      params: {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(typeFilter ? { type: typeFilter } : {}),
      },
    });
    setAlerts(res.data.alerts || []);
    setRisk(res.data.shortageRisk || null);
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleAck = async (id) => {
    await api.put(`/alerts/${id}/acknowledge`);
    await loadAlerts();
  };

  return (
    <DashboardLayout
      title={t('alerts.title')}
      subtitle={t('alerts.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.alerts') }]}
    >
      <RiskIndicatorCard risk={risk} />

      <Card>
        <CardHeader
          title={t('alerts.listTitle')}
          subtitle={t('alerts.listSub')}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-36"
                aria-label="Filter alert status"
              >
                <option value="active">{t('alerts.activeOnly')}</option>
                <option value="acknowledged">{t('alerts.acknowledgedOnly')}</option>
                <option value="">{t('alerts.allAlerts')}</option>
              </Select>
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-44"
                aria-label="Filter alert type"
              >
                <option value="">{t('alerts.allTypes')}</option>
                <option value="source_threshold">Source Threshold</option>
                <option value="quality_review">Quality Review</option>
                <option value="complaint_sla">Complaint SLA</option>
              </Select>
            </div>
          }
        />
        <CardBody className="space-y-3">
          {alerts.map((al) => (
            <div
              key={al._id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-line bg-white"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge status={al.severity} />
                  <span className="font-display text-sm font-bold text-navy">{al.title}</span>
                  {al.isSampleData && <Badge tone="warning">Sample Trigger</Badge>}
                </div>
                <p className="text-xs text-ink">{al.message}</p>
                <p className="text-[11px] text-ink-muted">
                  Rule: {al.ruleExplained} · Created {formatDate(al.createdAt, true)}
                </p>
              </div>

              <div className="shrink-0">
                {al.acknowledgedAt ? (
                  <div className="text-xs text-emerald-700 inline-flex items-center gap-1 font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    Ack by {al.acknowledgedBy?.name || 'Staff'}
                  </div>
                ) : (
                  canAck && (
                    <Button size="sm" variant="secondary" onClick={() => handleAck(al._id)}>
                      Acknowledge
                    </Button>
                  )
                )}
              </div>
            </div>
          ))}

          {alerts.length === 0 && (
            <EmptyState
              icon={BellRing}
              title="No alerts match the current filter"
              description="Threshold alerts will appear automatically when source, quality, or complaint SLA rules trigger."
            />
          )}
        </CardBody>
      </Card>
    </DashboardLayout>
  );
}
