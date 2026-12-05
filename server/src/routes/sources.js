import express from 'express';
import WaterSource from '../models/WaterSource.js';
import SourceReading from '../models/SourceReading.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getActiveConfig, classifySourceLevel } from '../utils/riskEngine.js';
import { syncSourceThresholdAlert } from '../utils/alertEngine.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// GET /api/sources — List 7 principal sources with latest reading & threshold status
router.get('/sources', async (_req, res, next) => {
  try {
    const config = await getActiveConfig();
    const sources = await WaterSource.find().sort({ withinMumbai: -1, name: 1 }).lean();
    const enriched = await Promise.all(
      sources.map(async (src) => {
        const latestReading = await SourceReading.findOne({ sourceId: src._id })
          .sort({ observedAt: -1 })
          .populate('enteredBy', 'name role')
          .lean();
        const readingCount = await SourceReading.countDocuments({ sourceId: src._id });
        const classification = classifySourceLevel(latestReading, config);
        return {
          ...src,
          latestReading,
          readingCount,
          thresholdStatus: classification.status,
          thresholdReason: classification.reason,
        };
      })
    );
    res.json({
      sources: enriched,
      thresholds: {
        normalMinPct: config.sourceNormalMinPct,
        warningMinPct: config.sourceWarningMinPct,
        staleReadingDays: config.staleReadingDays,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/sources/:id (Admin only)
router.put('/sources/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const source = await WaterSource.findById(req.params.id);
    if (!source) return res.status(404).json({ message: 'Water source not found.' });
    const { region, notes, baselineNote, active, coordinates } = req.body;
    if (region !== undefined) source.region = String(region).trim();
    if (notes !== undefined) source.notes = String(notes).trim();
    if (baselineNote !== undefined) source.baselineNote = String(baselineNote).trim();
    if (active !== undefined) source.active = Boolean(active);
    if (coordinates && coordinates.lat !== undefined && coordinates.lng !== undefined) {
      source.coordinates = { lat: Number(coordinates.lat), lng: Number(coordinates.lng) };
    }
    await source.save();

    await recordAudit({
      action: 'UPDATE_SOURCE',
      entityType: 'WaterSource',
      entityId: source._id,
      summary: `Updated metadata for source ${source.name}`,
      user: req.user,
    });

    res.json({ source });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/sources/:id (Restricted for the 7 default sources)
router.delete('/sources/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const source = await WaterSource.findById(req.params.id);
    if (!source) return res.status(404).json({ message: 'Water source not found.' });
    if (source.isDefaultReference) {
      return res.status(403).json({
        message: 'Deletion of Mumbai’s seven principal reference reservoirs is disabled.',
      });
    }
    await source.deleteOne();
    res.json({ message: 'Source deleted.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/sources/:id/readings
router.get('/sources/:id/readings', async (req, res, next) => {
  try {
    const source = await WaterSource.findById(req.params.id).lean();
    if (!source) return res.status(404).json({ message: 'Water source not found.' });
    const readings = await SourceReading.find({ sourceId: source._id })
      .sort({ observedAt: -1 })
      .populate('enteredBy', 'name role')
      .lean();
    res.json({ source, readings });
  } catch (err) {
    next(err);
  }
});

// POST /api/sources/:id/readings (Officer/Admin)
router.post('/sources/:id/readings', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const source = await WaterSource.findById(req.params.id);
    if (!source) return res.status(404).json({ message: 'Water source not found.' });

    const { value, unit, percentage, observedAt, dataSource, remarks } = req.body;
    if (value === undefined || value === null || value === '') {
      return res.status(400).json({ message: 'Observed level/stock value is required.' });
    }
    const parsedPct =
      percentage === undefined || percentage === null || percentage === ''
        ? null
        : Number(percentage);
    if (parsedPct !== null && (Number.isNaN(parsedPct) || parsedPct < 0 || parsedPct > 100)) {
      return res.status(400).json({ message: 'Percentage must be between 0 and 100 when provided.' });
    }

    const chosenSource = dataSource || 'manual';
    const reading = await SourceReading.create({
      sourceId: source._id,
      value: Number(value),
      unit: unit || 'ML',
      percentage: parsedPct,
      observedAt: observedAt ? new Date(observedAt) : new Date(),
      dataSource: chosenSource,
      isSampleData: chosenSource === 'sample',
      enteredBy: req.user._id,
      remarks: remarks || '',
    });

    await syncSourceThresholdAlert(source, reading);
    await recordAudit({
      action: 'CREATE_SOURCE_READING',
      entityType: 'SourceReading',
      entityId: reading._id,
      summary: `Added reading for ${source.name}: ${reading.value} ${reading.unit}`,
      user: req.user,
    });

    const populated = await SourceReading.findById(reading._id).populate('enteredBy', 'name role').lean();
    res.status(201).json({ reading: populated });
  } catch (err) {
    next(err);
  }
});

// PUT /api/readings/:id (Officer/Admin)
router.put('/readings/:id', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const reading = await SourceReading.findById(req.params.id);
    if (!reading) return res.status(404).json({ message: 'Reading not found.' });

    const { value, unit, percentage, observedAt, dataSource, remarks } = req.body;
    if (value !== undefined) reading.value = Number(value);
    if (unit !== undefined) reading.unit = String(unit).trim();
    if (percentage !== undefined) {
      reading.percentage = percentage === '' || percentage === null ? null : Number(percentage);
    }
    if (observedAt !== undefined) reading.observedAt = new Date(observedAt);
    if (dataSource !== undefined) {
      reading.dataSource = dataSource;
      reading.isSampleData = dataSource === 'sample';
    }
    if (remarks !== undefined) reading.remarks = String(remarks);
    await reading.save();

    const source = await WaterSource.findById(reading.sourceId);
    if (source) await syncSourceThresholdAlert(source, reading);

    await recordAudit({
      action: 'UPDATE_SOURCE_READING',
      entityType: 'SourceReading',
      entityId: reading._id,
      summary: `Edited source reading ${reading._id}`,
      user: req.user,
    });

    const populated = await SourceReading.findById(reading._id).populate('enteredBy', 'name role').lean();
    res.json({ reading: populated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/readings/:id (Admin only)
router.delete('/readings/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const reading = await SourceReading.findById(req.params.id);
    if (!reading) return res.status(404).json({ message: 'Reading not found.' });
    await reading.deleteOne();

    await recordAudit({
      action: 'DELETE_SOURCE_READING',
      entityType: 'SourceReading',
      entityId: req.params.id,
      summary: `Deleted source reading ${req.params.id} (${reading.value} ${reading.unit})`,
      user: req.user,
    });

    res.json({ message: 'Reading deleted and audited.' });
  } catch (err) {
    next(err);
  }
});

export default router;
