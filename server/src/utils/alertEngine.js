import Alert from '../models/Alert.js';
import Complaint from '../models/Complaint.js';
import { getActiveConfig, classifySourceLevel } from './riskEngine.js';
import { notifyRoleUsers } from '../services/notificationService.js';

export async function syncSourceThresholdAlert(source, reading) {
  const config = await getActiveConfig();
  const result = classifySourceLevel(reading, config);
  if (result.status === 'Critical' || result.status === 'Warning') {
    const severity = result.status === 'Critical' ? 'critical' : 'warning';
    const existing = await Alert.findOne({
      type: 'source_threshold',
      relatedRecordId: String(reading._id),
    });
    if (!existing) {
      const created = await Alert.create({
        type: 'source_threshold',
        severity,
        title: `${source.name}: ${result.status} Level Threshold`,
        message: `${source.name} recorded ${reading.value} ${reading.unit}${reading.percentage !== null ? ` (${reading.percentage}%)` : ''}.`,
        ruleExplained: result.reason,
        relatedModel: 'SourceReading',
        relatedRecordId: String(reading._id),
        isSampleData: Boolean(reading.isSampleData),
      });

      if (severity === 'critical' && !reading.isSampleData) {
        notifyRoleUsers(['officer', 'admin'], (u) => ({
          category: 'alert',
          eventType: 'critical_alert',
          eventKey: `source_critical:${created._id}:${u._id}`,
          data: { title: created.title, message: created.message },
          link: '/sources',
        }));
      }
    }
  }
}

export async function syncQualityReviewAlert(reading) {
  if (reading.reviewStatus === 'Review required') {
    const existing = await Alert.findOne({
      type: 'quality_review',
      relatedRecordId: String(reading._id),
    });
    if (!existing) {
      const created = await Alert.create({
        type: 'quality_review',
        severity: 'warning',
        title: `Ward ${reading.wardCode} Quality Review Required`,
        message: `${reading.samplingLocation}: ${reading.flagReasons.join('; ')}`,
        ruleExplained: 'Configured reference water-quality thresholds exceeded; officer verification needed.',
        relatedModel: 'QualityReading',
        relatedRecordId: String(reading._id),
        isSampleData: Boolean(reading.isSampleData),
      });

      if (!reading.isSampleData) {
        notifyRoleUsers(['officer', 'admin'], (u) => ({
          category: 'quality',
          eventType: 'critical_alert',
          eventKey: `quality_review:${created._id}:${u._id}`,
          data: { title: created.title, message: created.message },
          link: '/quality',
        }));
      }
    }
  }
}

export async function syncComplaintSlaAlerts() {
  const config = await getActiveConfig();
  const slaDays = config.complaintSlaDays || 7;
  const cutoff = new Date(Date.now() - slaDays * 24 * 60 * 60 * 1000);
  const overdue = await Complaint.find({
    status: { $in: ['Submitted', 'Verified', 'In Progress'] },
    createdAt: { $lte: cutoff },
  }).lean();

  for (const c of overdue) {
    const existing = await Alert.findOne({
      type: 'complaint_sla',
      relatedRecordId: String(c._id),
    });
    if (!existing) {
      await Alert.create({
        type: 'complaint_sla',
        severity: 'warning',
        title: `Complaint ${c.complaintCode} Open > ${slaDays} Days`,
        message: `Ward ${c.wardCode} (${c.locality}) remains in "${c.status}" status.`,
        ruleExplained: `Project SLA rule: highlight unresolved complaints older than ${slaDays} days.`,
        relatedModel: 'Complaint',
        relatedRecordId: String(c._id),
        isSampleData: Boolean(c.isSampleData),
      });
    }
  }
}
