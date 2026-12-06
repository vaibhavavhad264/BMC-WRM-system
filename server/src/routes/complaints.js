import express from 'express';
import mongoose from 'mongoose';
import { Readable } from 'node:stream';
import path from 'node:path';
import Complaint from '../models/Complaint.js';
import Ward from '../models/Ward.js';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadComplaintPhoto } from '../middleware/upload.js';
import { recordAudit } from '../utils/audit.js';
import { dispatchNotification, notifyRoleUsers } from '../services/notificationService.js';

const router = express.Router();

function getPhotoBucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'complaint_photos',
  });
}

async function saveBufferToGridFs(file, filename) {
  const bucket = getPhotoBucket();
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      contentType: file.mimetype || 'image/jpeg',
    });
    Readable.from(file.buffer)
      .pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => resolve(uploadStream.id));
  });
}

const ALLOWED_TRANSITIONS = {
  Submitted: ['Verified', 'Rejected'],
  Verified: ['In Progress', 'Rejected'],
  'In Progress': ['Resolved', 'Rejected'],
  Resolved: [],
  Rejected: [],
};

// GET /api/complaints/public — Non-sensitive summary for public map & dashboard (zero citizen PII)
router.get('/public', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.wardCode) filter.wardCode = req.query.wardCode;
    if (req.query.adminZoneCode) filter.adminZoneCode = req.query.adminZoneCode;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.status) filter.status = req.query.status;

    const complaints = await Complaint.find(filter)
      .select('complaintCode category wardCode adminZoneCode locality approxCoordinates status isSampleData createdAt updatedAt')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ complaints });
  } catch (err) {
    next(err);
  }
});

// GET /api/complaints — Role-scoped list
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') {
      filter.citizenId = req.user._id;
    } else if (req.user.role === 'officer') {
      if (req.query.scope === 'assigned') {
        filter.$or = [
          { assignedTo: req.user._id },
          ...(req.user.assignedWards?.length ? [{ wardCode: { $in: req.user.assignedWards } }] : []),
          ...(req.user.assignedZones?.length ? [{ adminZoneCode: { $in: req.user.assignedZones } }] : []),
        ];
      }
    }

    if (req.query.wardCode) filter.wardCode = req.query.wardCode;
    if (req.query.adminZoneCode) filter.adminZoneCode = req.query.adminZoneCode;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      const regex = new RegExp(String(req.query.search).trim(), 'i');
      filter.$and = [
        ...(filter.$and || []),
        { $or: [{ complaintCode: regex }, { locality: regex }, { description: regex }, { wardCode: regex }] },
      ];
    }

    let query = Complaint.find(filter)
      .sort({ createdAt: -1 })
      .populate('assignedTo', 'name role');

    // Protect citizen PII from unnecessary exposure; only include citizen reference name for officer/admin or own record
    if (req.user.role !== 'citizen') {
      query = query.populate('citizenId', 'name');
    }

    const complaints = await query.lean();
    res.json({ complaints });
  } catch (err) {
    next(err);
  }
});

// GET /api/complaints/:id/photo — Authenticated & role-scoped complaint photo stream from GridFS
router.get('/:id/photo', requireAuth, async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .select('citizenId photoFileId photoUrl')
      .lean();
    if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });

    if (req.user.role === 'citizen' && String(complaint.citizenId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only view photos from your own complaints.' });
    }
    if (!complaint.photoFileId) {
      return res.status(404).json({ message: 'No photograph attached to this complaint.' });
    }

    const bucket = getPhotoBucket();
    const files = await bucket.find({ _id: complaint.photoFileId }).toArray();
    if (!files.length) {
      return res.status(404).json({ message: 'Complaint photograph not found in storage.' });
    }

    res.set('Content-Type', files[0].contentType || 'image/jpeg');
    res.set('Cache-Control', 'private, max-age=3600');
    const downloadStream = bucket.openDownloadStream(complaint.photoFileId);
    downloadStream.on('error', (err) => next(err));
    downloadStream.pipe(res);
  } catch (err) {
    next(err);
  }
});

// GET /api/complaints/:id
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('assignedTo', 'name role')
      .populate('citizenId', 'name')
      .lean();
    if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });

    if (
      req.user.role === 'citizen' &&
      String(complaint.citizenId?._id || complaint.citizenId) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: 'You can only view your own complaints.' });
    }
    res.json({ complaint });
  } catch (err) {
    next(err);
  }
});

// POST /api/complaints — Citizen submits complaint with optional photo
router.post(
  '/',
  requireAuth,
  requireRole('citizen'),
  uploadComplaintPhoto.single('photo'),
  async (req, res, next) => {
    try {
      const { category, description, wardCode, locality, lat, lng } = req.body;
      if (!category || !description || !wardCode || !locality) {
        return res.status(400).json({
          message: 'Category, ward, locality/landmark, and description are required.',
        });
      }

      const ward = await Ward.findOne({ wardCode }).lean();
      if (!ward) return res.status(400).json({ message: `Invalid BMC ward code: ${wardCode}` });

      const count = await Complaint.countDocuments();
      const complaintCode = `MWC-${new Date().getFullYear()}-${String(1001 + count)}`;

      // Use provided approximate pin if given; otherwise do not invent coordinates
      const parsedLat = lat !== undefined && lat !== '' && lat !== null ? Number(lat) : null;
      const parsedLng = lng !== undefined && lng !== '' && lng !== null ? Number(lng) : null;

      const complaintId = new mongoose.Types.ObjectId();
      let photoFileId = null;
      let photoUrl = null;

      if (req.file?.buffer) {
        const ext = path.extname(req.file.originalname || '').toLowerCase() || '.jpg';
        const safeName = `complaint-${complaintCode}${ext}`;
        photoFileId = await saveBufferToGridFs(req.file, safeName);
        photoUrl = `/api/complaints/${complaintId}/photo`;
      }

      const complaint = await Complaint.create({
        _id: complaintId,
        complaintCode,
        citizenId: req.user._id,
        category,
        description: String(description).trim(),
        wardCode: ward.wardCode,
        adminZoneCode: ward.adminZoneCode,
        locality: String(locality).trim(),
        approxCoordinates: {
          lat: Number.isFinite(parsedLat) ? parsedLat : null,
          lng: Number.isFinite(parsedLng) ? parsedLng : null,
        },
        photoUrl,
        photoFileId,
        status: 'Submitted',
        statusHistory: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            note: 'Complaint submitted by citizen.',
            changedBy: req.user._id,
            changedByName: req.user.name,
            changedAt: new Date(),
          },
        ],
        isSampleData: false,
      });

      await recordAudit({
        action: 'CREATE_COMPLAINT',
        entityType: 'Complaint',
        entityId: complaint._id,
        summary: `Citizen submitted ${complaintCode} (${category}) in Ward ${ward.wardCode}`,
        user: req.user,
      });

      // Notify citizen & officers asynchronously (external failures never block submission)
      dispatchNotification({
        recipient: req.user,
        category: 'complaint',
        eventType: 'complaint_submitted',
        eventKey: `complaint_submitted:${complaint._id}`,
        data: { complaintCode: complaint.complaintCode, wardCode: complaint.wardCode, status: complaint.status },
        link: `/complaints/${complaint._id}`,
      });

      notifyRoleUsers(['officer'], (officer) => ({
        category: 'complaint',
        eventType: 'officer_assigned',
        eventKey: `complaint_new_officer:${complaint._id}:${officer._id}`,
        data: { complaintCode: complaint.complaintCode, wardCode: complaint.wardCode, locality: complaint.locality },
        link: `/complaints/${complaint._id}`,
      }));

      res.status(201).json({ complaint });
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/complaints/:id/status — Officer/Admin updates status, inspection notes, or assignment
router.put('/:id/status', requireAuth, requireRole('officer', 'admin'), async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });

    const { status, note, officerNotes, rejectionReason, assignedTo } = req.body;
    const oldStatus = complaint.status;

    if (status && status !== oldStatus) {
      const allowed = ALLOWED_TRANSITIONS[oldStatus] || [];
      if (!allowed.includes(status)) {
        return res.status(400).json({
          message: `Invalid status transition from "${oldStatus}" to "${status}".`,
        });
      }
      if (status === 'Rejected' && (!rejectionReason || !String(rejectionReason).trim())) {
        return res.status(400).json({
          message: 'A rejection reason is required when marking a complaint as Rejected.',
        });
      }
      complaint.status = status;
      if (status === 'Rejected') {
        complaint.rejectionReason = String(rejectionReason).trim();
      }
      complaint.statusHistory.push({
        oldStatus,
        newStatus: status,
        note: note ? String(note).trim() : `Status updated to ${status}`,
        changedBy: req.user._id,
        changedByName: req.user.name,
        changedAt: new Date(),
      });
    }

    if (officerNotes !== undefined) complaint.officerNotes = String(officerNotes).trim();
    if (assignedTo !== undefined) {
      complaint.assignedTo = assignedTo || null;
    } else if (!complaint.assignedTo && req.user.role === 'officer') {
      complaint.assignedTo = req.user._id;
    }

    await complaint.save();

    await recordAudit({
      action: 'UPDATE_COMPLAINT_STATUS',
      entityType: 'Complaint',
      entityId: complaint._id,
      summary: `Complaint ${complaint.complaintCode}: ${oldStatus} -> ${complaint.status}`,
      user: req.user,
    });

    if (complaint.status !== oldStatus) {
      dispatchNotification({
        recipient: String(complaint.citizenId),
        category: 'complaint',
        eventType: 'complaint_status',
        eventKey: `complaint_status:${complaint._id}:${complaint.status}`,
        data: {
          complaintCode: complaint.complaintCode,
          wardCode: complaint.wardCode,
          status: complaint.status,
          rejectionReason: complaint.rejectionReason,
        },
        link: `/complaints/${complaint._id}`,
      });
    }

    if (assignedTo && String(assignedTo) !== String(req.user._id)) {
      const assignedOfficer = await User.findById(assignedTo);
      if (assignedOfficer) {
        dispatchNotification({
          recipient: assignedOfficer,
          category: 'complaint',
          eventType: 'officer_assigned',
          eventKey: `complaint_assigned:${complaint._id}:${assignedOfficer._id}`,
          data: {
            complaintCode: complaint.complaintCode,
            wardCode: complaint.wardCode,
            locality: complaint.locality,
          },
          link: `/complaints/${complaint._id}`,
        });
      }
    }

    const populated = await Complaint.findById(complaint._id)
      .populate('assignedTo', 'name role')
      .populate('citizenId', 'name')
      .lean();
    res.json({ complaint: populated });
  } catch (err) {
    next(err);
  }
});

export default router;
