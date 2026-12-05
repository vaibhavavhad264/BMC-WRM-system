import mongoose from 'mongoose';

const wardWaterRecordSchema = new mongoose.Schema(
  {
    wardCode: { type: String, required: true, trim: true, index: true },
    adminZoneCode: { type: String, required: true, trim: true, index: true },
    period: { type: String, required: true, trim: true }, // e.g. "2026-11" or "2026-11-15"
    metricType: {
      type: String,
      enum: ['supply', 'consumption'],
      required: true,
    },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, required: true, default: 'MLD', trim: true },
    dataSource: {
      type: String,
      enum: ['sample', 'manual', 'imported'],
      default: 'manual',
    },
    isSampleData: { type: Boolean, default: false },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

export default mongoose.model('WardWaterRecord', wardWaterRecordSchema);
