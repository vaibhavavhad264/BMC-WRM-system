import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['source_threshold', 'quality_review', 'complaint_sla', 'shortage_risk'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'warning',
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    ruleExplained: { type: String, default: '' },
    relatedModel: { type: String, default: '' },
    relatedRecordId: { type: String, default: '' },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    acknowledgedAt: { type: Date, default: null },
    isSampleData: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Alert', alertSchema);
