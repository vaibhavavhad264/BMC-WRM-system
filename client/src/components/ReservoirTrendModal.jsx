import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../services/api';
import Modal from './ui/Modal';
import Badge from './ui/Badge';
import EmptyState from './ui/EmptyState';
import { formatDate, formatShortDate, getDataSourceLabel } from '../utils/formatters';

export default function ReservoirTrendModal({ source, open, onClose }) {
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !source?._id) return;
    setLoading(true);
    api
      .get(`/sources/${source._id}/readings`)
      .then((res) => setReadings(res.data.readings || []))
      .catch(() => setReadings([]))
      .finally(() => setLoading(false));
  }, [open, source]);

  const chartData = [...readings]
    .reverse()
    .map((r) => ({
      date: formatShortDate(r.observedAt),
      fullDate: formatDate(r.observedAt),
      value: r.value,
      percentage: r.percentage,
      unit: r.unit,
    }));

  const hasMultiPointPct = chartData.filter((d) => d.percentage !== null && d.percentage !== undefined).length >= 2;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={source ? `${source.name} — Observation History` : 'Reservoir History'}
      subtitle={source ? `${source.region} · ${source.withinMumbai ? 'Within Mumbai' : 'Outside Mumbai'}` : ''}
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <div className="py-12 text-center text-sm text-ink-muted">Loading historical readings...</div>
      ) : (
        <div className="space-y-5">
          {source?.thresholdReason && (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 border border-line px-3.5 py-2.5 text-xs">
              <span className="text-ink-muted">{source.thresholdReason}</span>
              <Badge status={source.thresholdStatus} />
            </div>
          )}

          {chartData.length >= 2 ? (
            <div className="h-64 w-full border border-line rounded-xl p-3 bg-white">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    domain={hasMultiPointPct ? [0, 100] : ['auto', 'auto']}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    unit={hasMultiPointPct ? '%' : ''}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      name === 'percentage' ? `${val}%` : `${val}`,
                      name === 'percentage' ? 'Recorded %' : 'Value',
                    ]}
                    labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullDate || _label}
                  />
                  <Line
                    type="monotone"
                    dataKey={hasMultiPointPct ? 'percentage' : 'value'}
                    stroke="#0284C7"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#0284C7' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Insufficient historical trend points"
              description="A historical trend chart is shown only when multiple dated observations exist in MongoDB."
            />
          )}

          <div className="overflow-x-auto border border-line rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-line text-ink-muted">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Observed Date</th>
                  <th className="py-2.5 px-3 font-semibold">Recorded Value</th>
                  <th className="py-2.5 px-3 font-semibold">Percentage</th>
                  <th className="py-2.5 px-3 font-semibold">Data Provenance</th>
                  <th className="py-2.5 px-3 font-semibold">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {readings.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-ink">{formatDate(r.observedAt)}</td>
                    <td className="py-2.5 px-3 font-mono">
                      {Number(r.value).toLocaleString('en-IN')} {r.unit}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      {r.percentage !== null && r.percentage !== undefined ? `${r.percentage}%` : 'N/A'}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge tone={r.isSampleData ? 'warning' : 'info'}>
                        {r.isSampleData ? 'Sample (Demo)' : getDataSourceLabel(r.dataSource)}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted max-w-xs truncate" title={r.remarks}>
                      {r.remarks || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
