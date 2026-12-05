import express from 'express';
import Alert from '../models/Alert.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { syncComplaintSlaAlerts } from '../utils/alertEngine.js';
import { computeShortageRisk } from '../utils/riskEngine.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// GET /api/alerts
router.get('/', async (req, res, next) => {
  try {
    await syncComplaintSlaAlerts();
    const filter = {};
    if (req.query.type) filter.type = req.query.type;
    if (req.query.severity) filter.severity = req.query.severity;
    if (req.query.status === 'active') filter.acknowledgedAt = null;
    if (req.query.status === 'acknowledged') filter.acknowledgedAt = { $ne: null };

    const alerts = await Alert.find(filter)
      .sort({ acknowledgedAt: 1, createdAt: -1 })
      .populate('acknowledgedBy', 'name role')
      .lean();
    const shortageRisk = await computeShortageRisk();

    res.json({ alerts, shortageRisk });
  } catch (err) {
    next(err);
  }
});

// PUT /api/alerts/:id/acknowledge (Officer/Admin)
router.put('/:id/acknowledge', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id);
    if (!alert) return res.status(404).json({ message: 'Alert not found.' });
    alert.acknowledgedBy = req.user._id;
    alert.acknowledgedAt = new Date();
    await alert.save();

    await recordAudit({
      action: 'ACKNOWLEDGE_ALERT',
      entityType: 'Alert',
      entityId: alert._id,
      summary: `Acknowledged alert: ${alert.title}`,
      user: req.user,
    });

    const populated = await Alert.findById(alert._id).populate('acknowledgedBy', 'name role').lean();
    res.json({ alert: populated });
  } catch (err) {
    next(err);
  }
});

export default router;
