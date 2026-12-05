import mongoose from 'mongoose';

const systemConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'thresholds' },
    sourceNormalMinPct: { type: Number, default: 50 },
    sourceWarningMinPct: { type: Number, default: 30 },
    staleReadingDays: { type: Number, default: 14 },
    complaintSlaDays: { type: Number, default: 7 },
    heavyRainfallThresholdMm: { type: Number, default: 50 },
    qualityRanges: {
      phMin: { type: Number, default: 6.5 },
      phMax: { type: Number, default: 8.5 },
      turbidityMax: { type: Number, default: 5.0 },
      tdsMax: { type: Number, default: 500 },
    },
    rainfallSummaryNote: {
      type: String,
      default: 'Weather rainfall data provided by Open-Meteo (not a direct reservoir inflow sensor).',
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('SystemConfig', systemConfigSchema);
