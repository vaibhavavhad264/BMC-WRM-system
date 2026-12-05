import mongoose from 'mongoose';

const qualityReadingSchema = new mongoose.Schema(
  {
    wardCode: { type: String, required: true, trim: true, index: true },
    samplingLocation: { type: String, required: true, trim: true, maxlength: 200 },
    pH: { type: Number, min: 0, max: 14, default: null },
    turbidity: { type: Number, min: 0, default: null }, // NTU
    tds: { type: Number, min: 0, default: null }, // mg/L
    measuredAt: { type: Date, required: true, default: Date.now, index: true },
    measurementSource: {
      type: String,
      enum: ['sample', 'manual_field', 'manual_lab'],
      default: 'manual_field',
    },
    isSampleData: { type: Boolean, default: false },
    reviewStatus: {
      type: String,
      enum: ['Within configured range', 'Review required', 'Data unavailable'],
      default: 'Data unavailable',
    },
    flagReasons: [{ type: String }],
    officerNote: { type: String, default: '', maxlength: 600 },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('QualityReading', qualityReadingSchema);
