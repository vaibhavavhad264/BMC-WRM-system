import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../services/api';
import DashboardLayout from '../layouts/DashboardLayout';
import MlDemandForecastCard from '../components/MlDemandForecastCard';
import { Button, Card, CardBody, CardHeader, EmptyState, Input, Select } from '../components/ui';
import { exportReportCSV, exportReportPDF } from '../utils/exportUtils';
import { getCategoryLabel } from '../utils/formatters';

const STATUS_COLORS = {
  Submitted: '#0284C7',
  Verified: '#F59E0B',
  'In Progress': '#0891B2',
  Resolved: '#16A34A',
  Rejected: '#DC2626',
};

export default function AnalyticsPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState(null);
  const [zones, setZones] = useState([]);
  const [wards, setWards] = useState([]);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [zone, setZone] = useState('');
  const [ward, setWard] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/zones'), api.get('/wards')]).then(([zRes, wRes]) => {
      setZones(zRes.data.zones || []);
      setWards(wRes.data.wards || []);
    });
  }, []);

  useEffect(() => {
    api
      .get('/analytics/summary', { params: { ...(zone ? { zone } : {}), ...(ward ? { ward } : {}) } })
      .then((res) => setSummary(res.data));
  }, [zone, ward]);

  const handleExport = async (type) => {
    setExporting(true);
    try {
      const res = await api.get('/analytics/report', {
        params: {
          ...(fromDate ? { from: fromDate } : {}),
          ...(toDate ? { to: toDate } : {}),
          ...(zone ? { zone } : {}),
          ...(ward ? { ward } : {}),
        },
      });
      if (type === 'csv') exportReportCSV(res.data);
      else exportReportPDF(res.data);
    } finally {
      setExporting(false);
    }
  };

  const statusData = summary?.complaintsByStatus || [];
  const categoryData = (summary?.complaintsByCategory || []).map((c) => ({
    name: getCategoryLabel(c.category).split('/')[0].trim(),
    count: c.count,
  }));
  const wardComplaintData = summary?.complaintsByWard || [];
  const reservoirPctData = (summary?.sources || [])
    .filter((s) => s.latestReading?.percentage !== null && s.latestReading?.percentage !== undefined)
    .map((s) => ({
      name: s.name.replace(' (Lower Vaitarna)', ''),
      percentage: s.latestReading.percentage,
    }));

  return (
    <DashboardLayout
      title={t('analytics.title')}
      subtitle={t('analytics.subtitle')}
      breadcrumbs={[{ label: t('nav.dashboard'), to: '/dashboard' }, { label: t('nav.analytics') }]}
    >
      {/* Report Export & Filter Bar */}
      <Card>
        <CardHeader
          title={t('analytics.exportCardTitle')}
          subtitle={t('analytics.exportCardSub')}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" disabled={exporting} onClick={() => handleExport('csv')}>
                <FileSpreadsheet className="h-4 w-4" />
                {t('analytics.exportCsv')}
              </Button>
              <Button size="sm" variant="primary" disabled={exporting} onClick={() => handleExport('pdf')}>
                <FileDown className="h-4 w-4" />
                {t('analytics.exportPdf')}
              </Button>
            </div>
          }
        />
        <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input type="date" label={t('analytics.fromDate')} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <Input type="date" label={t('analytics.toDate')} value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <Select
            label={t('dashboard.allZones')}
            value={zone}
            onChange={(e) => {
              setZone(e.target.value);
              setWard('');
            }}
          >
            <option value="">{t('dashboard.allZones')}</option>
            {zones.map((z) => (
              <option key={z._id} value={z.zoneCode}>
                {z.zoneName}
              </option>
            ))}
          </Select>
          <Select label={t('complaints.wardLabel')} value={ward} onChange={(e) => setWard(e.target.value)}>
            <option value="">{t('complaints.allWards')}</option>
            {wards
              .filter((w) => !zone || w.adminZoneCode === zone)
              .map((w) => (
                <option key={w._id} value={w.wardCode}>
                  {w.wardName}
                </option>
              ))}
          </Select>
        </CardBody>
      </Card>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-12 min-w-0">
          <MlDemandForecastCard />
        </div>
        <Card className="lg:col-span-5">
          <CardHeader
            title="Complaint Status Mix"
            subtitle={`Resolution Rate: ${summary?.metrics?.resolutionRate ?? 0}% (${summary?.metrics?.resolvedComplaints ?? 0}/${summary?.metrics?.totalComplaints ?? 0})`}
          />
          <CardBody>
            {statusData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={3}
                    >
                      {statusData.map((entry) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#64748B'} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState title="No complaint records for current filter" />
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader title="Complaints by Issue Category" subtitle="Counts grouped across the 5 Mumbai civic categories" />
          <CardBody>
            {categoryData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} layout="vertical" margin={{ left: 24, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis dataKey="name" type="category" width={150} tick={{ fontSize: 11, fill: '#0F172A' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0284C7" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState title="No category data available" />
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader title="Latest Recorded Reservoir Stock (%)" subtitle="Only reservoirs with valid percentages shown" />
          <CardBody>
            {reservoirPctData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reservoirPctData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip formatter={(val) => [`${val}%`, 'Latest %']} />
                    <Bar dataKey="percentage" fill="#0891B2" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState title="No percentage observations recorded" />
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader title="Complaints by BMC Ward" subtitle="Wards with active or historical reports" />
          <CardBody>
            {wardComplaintData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wardComplaintData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="wardCode" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0B2545" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState title="No ward complaints for selected filter" />
            )}
          </CardBody>
        </Card>
      </div>
    </DashboardLayout>
  );
}
