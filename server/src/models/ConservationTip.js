import mongoose from 'mongoose';

const conservationTipSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: ['Household', 'Housing Society', 'Leak Prevention', 'Rainwater Harvesting'],
      default: 'Household',
    },
    summary: { type: String, required: true, trim: true, maxlength: 300 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    active: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('ConservationTip', conservationTipSchema);
