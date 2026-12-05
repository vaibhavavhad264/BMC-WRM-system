import express from 'express';
import WaterSource from '../models/WaterSource.js';
import SourceReading from '../models/SourceReading.js';
import WardWaterRecord from '../models/WardWaterRecord.js';
import QualityReading from '../models/QualityReading.js';
import Complaint from '../models/Complaint.js';
import Alert from '../models/Alert.js';
import Ward from '../models/Ward.js';
import { getActiveConfig, classifySourceLevel, computeShortageRisk } from '../utils/riskEngine.js';
import { syncComplaintSlaAlerts } from '../utils/alertEngine.js';

const router = express.Router();

// GET /api/analytics/summary
router.get('/summary', async (req, res, next) => {
  try {
    await syncComplaintSlaAlerts();
    const config = await getActiveConfig();
    const { zone, ward } = req.query;

    const sources = await WaterSource.find({ active: true }).sort({ withinMumbai: -1, name: 1 }).lean();
    const sourceCards = await Promise.all(
      sources.map(async (src) => {
        const readings = await SourceReading.find({ sourceId: src._id })
          .sort({ observedAt: -1 })
          .limit(12)
          .lean();
        const latest = readings[0] || null;
        const classification = classifySourceLevel(latest, config);
        return {
          ...src,
          latestReading: latest,
          historyCount: readings.length,
          history: [...readings].reverse(),
          thresholdStatus: classification.status,
          thresholdReason: classification.reason,
        };
      })
    );

    const complaintFilter = {};
    if (zone) complaintFilter.adminZoneCode = zone;
    if (ward) complaintFilter.wardCode = ward;

    const allComplaints = await Complaint.find(complaintFilter)
      .select('complaintCode category wardCode adminZoneCode status createdAt isSampleData')
      .lean();

    const byStatusMap = {};
    const byCategoryMap = {};
    const byWardMap = {};
    for (const c of allComplaints) {
      byStatusMap[c.status] = (byStatusMap[c.status] || 0) + 1;
      byCategoryMap[c.category] = (byCategoryMap[c.category] || 0) + 1;
      byWardMap[c.wardCode] = (byWardMap[c.wardCode] || 0) + 1;
    }

    const totalComplaints = allComplaints.length;
    const resolvedCount = byStatusMap['Resolved'] || 0;
    const openCount = (byStatusMap['Submitted'] || 0) + (byStatusMap['Verified'] || 0) + (byStatusMap['In Progress'] || 0);
    const resolutionRate = totalComplaints > 0 ? Math.round((resolvedCount / totalComplaints) * 100) : 0;

    const wardFilter = {};
    if (zone) wardFilter.adminZoneCode = zone;
    if (ward) wardFilter.wardCode = ward;
    const wardRecords = await WardWaterRecord.find(wardFilter).sort({ period: -1 }).lean();

    const qualityFilter = {};
    if (ward) qualityFilter.wardCode = ward;
    const qualityReadings = await QualityReading.find(qualityFilter).sort({ measuredAt: -1 }).limit(30).lean();

    const activeAlerts = await Alert.find({ acknowledgedAt: null }).sort({ createdAt: -1 }).limit(10).lean();
    const totalWards = await Ward.countDocuments();
    const shortageRisk = await computeShortageRisk();

    const hasSampleData =
      sourceCards.some((s) => s.latestReading?.isSampleData) ||
      allComplaints.some((c) => c.isSampleData) ||
      wardRecords.some((w) => w.isSampleData);

    res.json({
      provenance: {
        hasSampleData,
        label: 'Sample data — not an official live reading',
      },
      thresholds: {
        sourceNormalMinPct: config.sourceNormalMinPct,
        sourceWarningMinPct: config.sourceWarningMinPct,
        staleReadingDays: config.staleReadingDays,
        complaintSlaDays: config.complaintSlaDays,
        qualityRanges: config.qualityRanges,
      },
      sources: sourceCards,
      metrics: {
        monitoredReservoirs: sourceCards.length,
        totalWards,
        wardsWithRecords: new Set(wardRecords.map((r) => r.wardCode)).size,
        totalComplaints,
        openComplaints: openCount,
        resolvedComplaints: resolvedCount,
        resolutionRate,
        activeAlertsCount: activeAlerts.length,
        qualityReviewNeededCount: qualityReadings.filter((q) => q.reviewStatus === 'Review required').length,
      },
      shortageRisk,
      activeAlerts,
      complaintsByStatus: Object.entries(byStatusMap).map(([status, count]) => ({ status, count })),
      complaintsByCategory: Object.entries(byCategoryMap).map(([category, count]) => ({ category, count })),
      complaintsByWard: Object.entries(byWardMap)
        .map(([wardCode, count]) => ({ wardCode, count }))
        .sort((a, b) => b.count - a.count),
      wardRecords,
      qualityReadings: qualityReadings.slice(0, 8),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/analytics/report — Date-range filtered export payload
router.get('/report', async (req, res, next) => {
  try {
    const { from, to, zone, ward } = req.query;
    const dateFilter = {};
    if (from || to) {
      dateFilter.$gte = from ? new Date(from) : new Date('2020-01-01');
      const end = to ? new Date(to) : new Date();
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    const readingQuery = from || to ? { observedAt: dateFilter } : {};
    const sourceReadings = await SourceReading.find(readingQuery)
      .populate('sourceId', 'name withinMumbai region')
      .sort({ observedAt: -1 })
      .lean();

    const wardQuery = {};
    if (zone) wardQuery.adminZoneCode = zone;
    if (ward) wardQuery.wardCode = ward;
    const wardRecords = await WardWaterRecord.find(wardQuery).sort({ period: -1 }).lean();

    const complaintQuery = {};
    if (zone) complaintQuery.adminZoneCode = zone;
    if (ward) complaintQuery.wardCode = ward;
    if (from || to) complaintQuery.createdAt = dateFilter;

    const complaints = await Complaint.find(complaintQuery)
      .select('complaintCode category wardCode adminZoneCode locality status officerNotes rejectionReason isSampleData createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const qualityQuery = {};
    if (ward) qualityQuery.wardCode = ward;
    if (from || to) qualityQuery.measuredAt = dateFilter;
    const qualityReadings = await QualityReading.find(qualityQuery).sort({ measuredAt: -1 }).lean();

    res.json({
      generatedAt: new Date().toISOString(),
      filters: { from: from || null, to: to || null, zone: zone || 'All', ward: ward || 'All' },
      provenanceNote:
        'Prototype report: includes sample demonstration data and/or manually entered officer records. Not an official BMC report.',
      sourceReadings,
      wardRecords,
      complaints,
      qualityReadings,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
