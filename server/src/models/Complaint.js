import mongoose from 'mongoose';

const statusHistorySchema = new mongoose.Schema(
  {
    oldStatus: { type: String, default: null },
    newStatus: { type: String, required: true },
    note: { type: String, default: '' },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByName: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    complaintCode: { type: String, required: true, unique: true, trim: true },
    citizenId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: [
        'pipeline_leakage',
        'low_supply',
        'water_contamination',
        'damaged_infrastructure',
        'overflowing_tank',
      ],
      required: true,
      index: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 1500 },
    wardCode: { type: String, required: true, trim: true, index: true },
    adminZoneCode: { type: String, required: true, trim: true, index: true },
    locality: { type: String, required: true, trim: true, maxlength: 200 },
    approxCoordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    photoUrl: { type: String, default: null },
    photoFileId: { type: mongoose.Schema.Types.ObjectId, default: null },
    status: {
      type: String,
      enum: ['Submitted', 'Verified', 'In Progress', 'Resolved', 'Rejected'],
      default: 'Submitted',
      index: true,
    },
    rejectionReason: { type: String, default: '', maxlength: 500 },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    officerNotes: { type: String, default: '', maxlength: 1000 },
    statusHistory: [statusHistorySchema],
    isSampleData: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Complaint', complaintSchema);
