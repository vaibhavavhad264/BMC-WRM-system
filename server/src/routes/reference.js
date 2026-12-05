import express from 'express';
import AdminZone from '../models/AdminZone.js';
import Ward from '../models/Ward.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getActiveConfig } from '../utils/riskEngine.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// GET /api/zones
router.get('/zones', async (_req, res, next) => {
  try {
    const zones = await AdminZone.find().sort({ zoneCode: 1 }).lean();
    res.json({ zones });
  } catch (err) {
    next(err);
  }
});

// PUT /api/zones/:id (Admin only)
router.put('/zones/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { zoneName, wardCodes, notes } = req.body;
    const zone = await AdminZone.findById(req.params.id);
    if (!zone) return res.status(404).json({ message: 'Administrative zone not found.' });

    if (zoneName !== undefined) zone.zoneName = String(zoneName).trim();
    if (Array.isArray(wardCodes)) {
      zone.wardCodes = wardCodes;
      await Ward.updateMany(
        { wardCode: { $in: wardCodes } },
        { $set: { adminZoneCode: zone.zoneCode } }
      );
    }
    if (notes !== undefined) zone.notes = String(notes).trim();
    await zone.save();

    await recordAudit({
      action: 'UPDATE_ZONE',
      entityType: 'AdminZone',
      entityId: zone._id,
      summary: `Updated administrative zone ${zone.zoneCode}`,
      user: req.user,
      details: { wardCodes: zone.wardCodes },
    });

    res.json({ zone });
  } catch (err) {
    next(err);
  }
});

// GET /api/wards
router.get('/wards', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.zone) filter.adminZoneCode = req.query.zone;
    const wards = await Ward.find(filter).sort({ wardCode: 1 }).lean();
    res.json({ wards });
  } catch (err) {
    next(err);
  }
});

// PUT /api/wards/:id (Admin only)
router.put('/wards/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { adminZoneCode, localities, notes } = req.body;
    const ward = await Ward.findById(req.params.id);
    if (!ward) return res.status(404).json({ message: 'Ward not found.' });

    const prevZone = ward.adminZoneCode;
    if (adminZoneCode && adminZoneCode !== prevZone) {
      ward.adminZoneCode = adminZoneCode;
      await AdminZone.updateOne({ zoneCode: prevZone }, { $pull: { wardCodes: ward.wardCode } });
      await AdminZone.updateOne({ zoneCode: adminZoneCode }, { $addToSet: { wardCodes: ward.wardCode } });
    }
    if (localities !== undefined) ward.localities = String(localities).trim();
    if (notes !== undefined) ward.notes = String(notes).trim();
    await ward.save();

    await recordAudit({
      action: 'UPDATE_WARD',
      entityType: 'Ward',
      entityId: ward._id,
      summary: `Updated ward ${ward.wardCode} (Zone: ${ward.adminZoneCode})`,
      user: req.user,
    });

    res.json({ ward });
  } catch (err) {
    next(err);
  }
});

// GET /api/config
router.get('/config', async (_req, res, next) => {
  try {
    const config = await getActiveConfig();
    res.json({ config });
  } catch (err) {
    next(err);
  }
});

// PUT /api/config (Admin only)
router.put('/config', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const config = await getActiveConfig();
    const {
      sourceNormalMinPct,
      sourceWarningMinPct,
      staleReadingDays,
      complaintSlaDays,
      heavyRainfallThresholdMm,
      qualityRanges,
      rainfallSummaryNote,
    } = req.body;

    if (sourceNormalMinPct !== undefined) config.sourceNormalMinPct = Number(sourceNormalMinPct);
    if (sourceWarningMinPct !== undefined) config.sourceWarningMinPct = Number(sourceWarningMinPct);
    if (config.sourceWarningMinPct >= config.sourceNormalMinPct) {
      return res.status(400).json({ message: 'Warning threshold must be lower than Normal threshold.' });
    }
    if (staleReadingDays !== undefined) config.staleReadingDays = Number(staleReadingDays);
    if (complaintSlaDays !== undefined) config.complaintSlaDays = Number(complaintSlaDays);
    if (heavyRainfallThresholdMm !== undefined) config.heavyRainfallThresholdMm = Number(heavyRainfallThresholdMm);
    if (qualityRanges) {
      config.qualityRanges = {
        phMin: Number(qualityRanges.phMin ?? config.qualityRanges.phMin),
        phMax: Number(qualityRanges.phMax ?? config.qualityRanges.phMax),
        turbidityMax: Number(qualityRanges.turbidityMax ?? config.qualityRanges.turbidityMax),
        tdsMax: Number(qualityRanges.tdsMax ?? config.qualityRanges.tdsMax),
      };
    }
    if (rainfallSummaryNote !== undefined) config.rainfallSummaryNote = String(rainfallSummaryNote);
    config.updatedBy = req.user._id;
    await config.save();

    await recordAudit({
      action: 'UPDATE_CONFIG',
      entityType: 'SystemConfig',
      entityId: config._id,
      summary: 'Updated prototype thresholds and SLA rules',
      user: req.user,
    });

    res.json({ config });
  } catch (err) {
    next(err);
  }
});

export default router;
