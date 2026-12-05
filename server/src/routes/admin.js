import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// GET /api/admin/officers — Officers list for complaint assignment (Officer/Admin)
router.get('/officers', requireAuth, requireRole('officer', 'admin'), async (_req, res, next) => {
  try {
    const officers = await User.find({ role: { $in: ['officer', 'admin'] }, active: true })
      .select('name email role assignedZones assignedWards')
      .sort({ name: 1 })
      .lean();
    res.json({ officers });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users (Admin only)
router.get('/users', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users (Admin creates officer/admin/citizen)
router.post('/users', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, email, password, role, assignedZones, assignedWards } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Name, email, password, and role are required.' });
    }
    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) return res.status(409).json({ message: 'Email already registered.' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role,
      assignedZones: Array.isArray(assignedZones) ? assignedZones : [],
      assignedWards: Array.isArray(assignedWards) ? assignedWards : [],
    });

    await recordAudit({
      action: 'ADMIN_CREATE_USER',
      entityType: 'User',
      entityId: user._id,
      summary: `Created ${role} account for ${user.email}`,
      user: req.user,
    });

    res.status(201).json({ user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/users/:id (Admin updates role, status, assignments)
router.put('/users/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'User not found.' });

    const { role, active, assignedZones, assignedWards, name } = req.body;
    if (String(target._id) === String(req.user._id) && active === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own administrator account.' });
    }

    if (name !== undefined) target.name = String(name).trim();
    if (role !== undefined) target.role = role;
    if (active !== undefined) target.active = Boolean(active);
    if (Array.isArray(assignedZones)) target.assignedZones = assignedZones;
    if (Array.isArray(assignedWards)) target.assignedWards = assignedWards;
    await target.save();

    await recordAudit({
      action: 'ADMIN_UPDATE_USER',
      entityType: 'User',
      entityId: target._id,
      summary: `Updated user ${target.email} (role=${target.role}, active=${target.active})`,
      user: req.user,
    });

    res.json({ user: target.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/audit-logs (Admin only)
router.get('/audit-logs', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const logs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('performedBy', 'name email role')
      .lean();
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

export default router;
