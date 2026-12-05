import mongoose from 'mongoose';

const sourceReadingSchema = new mongoose.Schema(
  {
    sourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'WaterSource', required: true, index: true },
    value: { type: Number, required: true },
    unit: { type: String, required: true, trim: true, default: 'ML' },
    percentage: { type: Number, min: 0, max: 100, default: null },
    observedAt: { type: Date, required: true, default: Date.now, index: true },
    dataSource: {
      type: String,
      enum: ['sample', 'manual', 'imported'],
      default: 'manual',
      required: true,
    },
    isSampleData: { type: Boolean, default: false },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

export default mongoose.model('SourceReading', sourceReadingSchema);
