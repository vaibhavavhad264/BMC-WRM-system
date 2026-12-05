import express from 'express';
import QualityReading from '../models/QualityReading.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getActiveConfig, evaluateQualityReading } from '../utils/riskEngine.js';
import { syncQualityReviewAlert } from '../utils/alertEngine.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// GET /api/quality-readings
router.get('/', async (req, res, next) => {
  try {
    const config = await getActiveConfig();
    const filter = {};
    if (req.query.wardCode) filter.wardCode = req.query.wardCode;
    if (req.query.reviewStatus) filter.reviewStatus = req.query.reviewStatus;

    const readings = await QualityReading.find(filter)
      .sort({ measuredAt: -1 })
      .populate('enteredBy', 'name role')
      .lean();
    res.json({ readings, qualityRanges: config.qualityRanges });
  } catch (err) {
    next(err);
  }
});

// POST /api/quality-readings (Officer/Admin)
router.post('/', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const config = await getActiveConfig();
    const { wardCode, samplingLocation, pH, turbidity, tds, measuredAt, measurementSource, officerNote } = req.body;
    if (!wardCode || !samplingLocation) {
      return res.status(400).json({ message: 'Ward code and sampling location are required.' });
    }

    const parsed = {
      pH: pH === '' || pH === null || pH === undefined ? null : Number(pH),
      turbidity: turbidity === '' || turbidity === null || turbidity === undefined ? null : Number(turbidity),
      tds: tds === '' || tds === null || tds === undefined ? null : Number(tds),
    };
    const evalRes = evaluateQualityReading(parsed, config);
    const src = measurementSource || 'manual_field';

    const reading = await QualityReading.create({
      wardCode,
      samplingLocation: String(samplingLocation).trim(),
      ...parsed,
      measuredAt: measuredAt ? new Date(measuredAt) : new Date(),
      measurementSource: src,
      isSampleData: src === 'sample',
      reviewStatus: evalRes.reviewStatus,
      flagReasons: evalRes.flagReasons,
      officerNote: officerNote || '',
      enteredBy: req.user._id,
    });

    await syncQualityReviewAlert(reading);
    await recordAudit({
      action: 'CREATE_QUALITY_READING',
      entityType: 'QualityReading',
      entityId: reading._id,
      summary: `Logged water-quality observation in Ward ${wardCode} (${evalRes.reviewStatus})`,
      user: req.user,
    });

    const populated = await QualityReading.findById(reading._id).populate('enteredBy', 'name role').lean();
    res.status(201).json({ reading: populated });
  } catch (err) {
    next(err);
  }
});

// PUT /api/quality-readings/:id (Officer/Admin)
router.put('/:id', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const config = await getActiveConfig();
    const reading = await QualityReading.findById(req.params.id);
    if (!reading) return res.status(404).json({ message: 'Quality reading not found.' });

    const { wardCode, samplingLocation, pH, turbidity, tds, measuredAt, measurementSource, officerNote } = req.body;
    if (wardCode !== undefined) reading.wardCode = wardCode;
    if (samplingLocation !== undefined) reading.samplingLocation = String(samplingLocation).trim();
    if (pH !== undefined) reading.pH = pH === '' || pH === null ? null : Number(pH);
    if (turbidity !== undefined) reading.turbidity = turbidity === '' || turbidity === null ? null : Number(turbidity);
    if (tds !== undefined) reading.tds = tds === '' || tds === null ? null : Number(tds);
    if (measuredAt !== undefined) reading.measuredAt = new Date(measuredAt);
    if (measurementSource !== undefined) {
      reading.measurementSource = measurementSource;
      reading.isSampleData = measurementSource === 'sample';
    }
    if (officerNote !== undefined) reading.officerNote = String(officerNote);

    const evalRes = evaluateQualityReading(reading, config);
    reading.reviewStatus = evalRes.reviewStatus;
    reading.flagReasons = evalRes.flagReasons;
    await reading.save();

    await syncQualityReviewAlert(reading);
    const populated = await QualityReading.findById(reading._id).populate('enteredBy', 'name role').lean();
    res.json({ reading: populated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/quality-readings/:id (Admin only)
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const reading = await QualityReading.findById(req.params.id);
    if (!reading) return res.status(404).json({ message: 'Quality reading not found.' });
    await reading.deleteOne();
    await recordAudit({
      action: 'DELETE_QUALITY_READING',
      entityType: 'QualityReading',
      entityId: req.params.id,
      summary: `Deleted quality reading in Ward ${reading.wardCode}`,
      user: req.user,
    });
    res.json({ message: 'Quality reading deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
