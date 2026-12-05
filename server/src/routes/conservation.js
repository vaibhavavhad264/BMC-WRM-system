import express from 'express';
import ConservationTip from '../models/ConservationTip.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// GET /api/conservation-tips
router.get('/', async (req, res, next) => {
  try {
    const filter = req.query.all === 'true' ? {} : { active: true };
    if (req.query.category) filter.category = req.query.category;
    const tips = await ConservationTip.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ tips });
  } catch (err) {
    next(err);
  }
});

// POST /api/conservation-tips (Admin)
router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { title, category, summary, body, active } = req.body;
    if (!title || !summary || !body) {
      return res.status(400).json({ message: 'Title, summary, and detailed guidance are required.' });
    }
    const tip = await ConservationTip.create({
      title: String(title).trim(),
      category: category || 'Household',
      summary: String(summary).trim(),
      body: String(body).trim(),
      active: active !== undefined ? Boolean(active) : true,
      updatedBy: req.user._id,
    });
    await recordAudit({
      action: 'CREATE_CONSERVATION_TIP',
      entityType: 'ConservationTip',
      entityId: tip._id,
      summary: `Added conservation tip: ${tip.title}`,
      user: req.user,
    });
    res.status(201).json({ tip });
  } catch (err) {
    next(err);
  }
});

// PUT /api/conservation-tips/:id (Admin)
router.put('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const tip = await ConservationTip.findById(req.params.id);
    if (!tip) return res.status(404).json({ message: 'Conservation tip not found.' });
    const { title, category, summary, body, active } = req.body;
    if (title !== undefined) tip.title = String(title).trim();
    if (category !== undefined) tip.category = category;
    if (summary !== undefined) tip.summary = String(summary).trim();
    if (body !== undefined) tip.body = String(body).trim();
    if (active !== undefined) tip.active = Boolean(active);
    tip.updatedBy = req.user._id;
    await tip.save();
    res.json({ tip });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/conservation-tips/:id (Admin)
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const tip = await ConservationTip.findById(req.params.id);
    if (!tip) return res.status(404).json({ message: 'Conservation tip not found.' });
    await tip.deleteOne();
    res.json({ message: 'Conservation tip deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
