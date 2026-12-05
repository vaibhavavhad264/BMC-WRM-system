import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, getCategoryLabel } from './formatters';

export function exportReportCSV(reportData) {
  const rows = [];
  rows.push(['MUMBAI WATER RESOURCE MANAGEMENT SYSTEM — SUMMARY REPORT']);
  rows.push(['Generated At', new Date(reportData.generatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })]);
  rows.push(['Filters', `Zone: ${reportData.filters.zone}, Ward: ${reportData.filters.ward}, From: ${reportData.filters.from || 'All'}, To: ${reportData.filters.to || 'All'}`]);
  rows.push(['Data Provenance', 'Includes recorded observations, manually entered readings, and sample readings where indicated.']);
  rows.push([]);

  rows.push(['--- SOURCE READINGS ---']);
  rows.push(['Source', 'Within Mumbai', 'Value', 'Unit', 'Percentage', 'Observed At', 'Data Source', 'Sample Flag']);
  for (const r of reportData.sourceReadings || []) {
    rows.push([
      r.sourceId?.name || 'Unknown',
      r.sourceId?.withinMumbai ? 'Within Mumbai' : 'Outside Mumbai',
      r.value,
      r.unit,
      r.percentage !== null && r.percentage !== undefined ? `${r.percentage}%` : 'N/A',
      formatDate(r.observedAt),
      r.dataSource,
      r.isSampleData ? 'SAMPLE' : 'RECORDED',
    ]);
  }
  rows.push([]);

  rows.push(['--- WARD SUPPLY / CONSUMPTION RECORDS ---']);
  rows.push(['Ward', 'Zone', 'Period', 'Metric', 'Quantity', 'Unit', 'Data Source']);
  for (const w of reportData.wardRecords || []) {
    rows.push([w.wardCode, w.adminZoneCode, w.period, w.metricType, w.quantity, w.unit, w.dataSource]);
  }
  rows.push([]);

  rows.push(['--- COMPLAINTS SUMMARY ---']);
  rows.push(['Complaint ID', 'Ward', 'Zone', 'Category', 'Locality', 'Status', 'Submitted At']);
  for (const c of reportData.complaints || []) {
    rows.push([
      c.complaintCode,
      c.wardCode,
      c.adminZoneCode,
      getCategoryLabel(c.category),
      c.locality,
      c.status,
      formatDate(c.createdAt),
    ]);
  }

  const sanitizeCell = (val) => {
    const str = String(val ?? '');
    // Prevent CSV spreadsheet formula injection
    const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const csvContent = rows
    .map((r) => r.map(sanitizeCell).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `mumbai-wrms-report-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportReportPDF(reportData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  doc.setFillColor(11, 37, 69);
  doc.rect(0, 0, 595, 74, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('Mumbai Water Resource Management System', 36, 32);
  doc.setFontSize(10);
  doc.text('Civic Water Monitoring & Complaint Summary Report', 36, 52);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.text(`Generated: ${new Date(reportData.generatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`, 36, 94);
  doc.text(
    `Filters — Zone: ${reportData.filters.zone} | Ward: ${reportData.filters.ward} | Range: ${reportData.filters.from || 'Start'} to ${reportData.filters.to || 'Present'}`,
    36,
    108
  );
  doc.setTextColor(100, 116, 139);
  doc.text('Note: Includes recorded observations, manually entered officer records, and sample readings where marked.', 36, 122, { maxWidth: 520 });

  autoTable(doc, {
    startY: 145,
    head: [['Reservoir', 'Location', 'Value', '%', 'Observed', 'Provenance']],
    body: (reportData.sourceReadings || []).slice(0, 20).map((r) => [
      r.sourceId?.name || 'Source',
      r.sourceId?.withinMumbai ? 'Within Mumbai' : 'Outside Mumbai',
      `${r.value} ${r.unit}`,
      r.percentage !== null && r.percentage !== undefined ? `${r.percentage}%` : 'N/A',
      formatDate(r.observedAt),
      r.isSampleData ? 'Sample (Demo)' : r.dataSource,
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [2, 132, 199] },
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 18,
    head: [['Ward', 'Zone', 'Period', 'Metric', 'Quantity', 'Source']],
    body: (reportData.wardRecords || []).slice(0, 20).map((w) => [
      w.wardCode,
      w.adminZoneCode,
      w.period,
      w.metricType,
      `${w.quantity} ${w.unit}`,
      w.isSampleData ? 'Sample' : w.dataSource,
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [8, 145, 178] },
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 18,
    head: [['Complaint ID', 'Ward', 'Category', 'Locality', 'Status', 'Date']],
    body: (reportData.complaints || []).slice(0, 25).map((c) => [
      c.complaintCode,
      c.wardCode,
      getCategoryLabel(c.category),
      c.locality,
      c.status,
      formatDate(c.createdAt),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [11, 37, 69] },
  });

  doc.save(`mumbai-wrms-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
