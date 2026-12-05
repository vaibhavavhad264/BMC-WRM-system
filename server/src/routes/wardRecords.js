import express from 'express';
import Ward from '../models/Ward.js';
import WardWaterRecord from '../models/WardWaterRecord.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// GET /api/ward-records
router.get('/', async (req, res, next) => {
  try {
    const { wardCode, adminZoneCode, period, metricType } = req.query;
    const filter = {};
    if (wardCode) filter.wardCode = wardCode;
    if (adminZoneCode) filter.adminZoneCode = adminZoneCode;
    if (period) filter.period = period;
    if (metricType) filter.metricType = metricType;

    const records = await WardWaterRecord.find(filter)
      .sort({ period: -1, wardCode: 1 })
      .populate('enteredBy', 'name role')
      .lean();
    res.json({ records });
  } catch (err) {
    next(err);
  }
});

// POST /api/ward-records (Officer/Admin)
router.post('/', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const { wardCode, period, metricType, quantity, unit, dataSource, notes } = req.body;
    if (!wardCode || !period || !metricType || quantity === undefined) {
      return res.status(400).json({ message: 'Ward, period, metric type, and quantity are required.' });
    }
    const ward = await Ward.findOne({ wardCode }).lean();
    if (!ward) return res.status(400).json({ message: `Unknown BMC ward code: ${wardCode}` });

    const chosenSource = dataSource || 'manual';
    const record = await WardWaterRecord.create({
      wardCode: ward.wardCode,
      adminZoneCode: ward.adminZoneCode,
      period: String(period).trim(),
      metricType,
      quantity: Number(quantity),
      unit: unit || 'MLD',
      dataSource: chosenSource,
      isSampleData: chosenSource === 'sample',
      enteredBy: req.user._id,
      notes: notes || '',
    });

    await recordAudit({
      action: 'CREATE_WARD_RECORD',
      entityType: 'WardWaterRecord',
      entityId: record._id,
      summary: `Recorded ${metricType} for Ward ${ward.wardCode} (${period}): ${quantity} ${record.unit}`,
      user: req.user,
    });

    const populated = await WardWaterRecord.findById(record._id).populate('enteredBy', 'name role').lean();
    res.status(201).json({ record: populated });
  } catch (err) {
    next(err);
  }
});

// PUT /api/ward-records/:id (Officer/Admin)
router.put('/:id', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const record = await WardWaterRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Ward water record not found.' });

    const { period, metricType, quantity, unit, dataSource, notes } = req.body;
    if (period !== undefined) record.period = String(period).trim();
    if (metricType !== undefined) record.metricType = metricType;
    if (quantity !== undefined) record.quantity = Number(quantity);
    if (unit !== undefined) record.unit = String(unit).trim();
    if (dataSource !== undefined) {
      record.dataSource = dataSource;
      record.isSampleData = dataSource === 'sample';
    }
    if (notes !== undefined) record.notes = String(notes);
    await record.save();

    await recordAudit({
      action: 'UPDATE_WARD_RECORD',
      entityType: 'WardWaterRecord',
      entityId: record._id,
      summary: `Updated ward record for Ward ${record.wardCode} (${record.period})`,
      user: req.user,
    });

    const populated = await WardWaterRecord.findById(record._id).populate('enteredBy', 'name role').lean();
    res.json({ record: populated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/ward-records/:id (Admin only)
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const record = await WardWaterRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ message: 'Ward water record not found.' });
    await record.deleteOne();

    await recordAudit({
      action: 'DELETE_WARD_RECORD',
      entityType: 'WardWaterRecord',
      entityId: req.params.id,
      summary: `Deleted ward record for Ward ${record.wardCode} (${record.period})`,
      user: req.user,
    });

    res.json({ message: 'Ward record deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
