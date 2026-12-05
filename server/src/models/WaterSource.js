import mongoose from 'mongoose';

const waterSourceSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, unique: true, trim: true },
    sourceType: { type: String, default: 'Impounded Reservoir / Lake' },
    withinMumbai: { type: Boolean, required: true },
    region: { type: String, required: true, trim: true },
    coordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    active: { type: Boolean, default: true },
    isDefaultReference: { type: Boolean, default: true },
    baselineNote: {
      type: String,
      default: 'Illustrative demo reference; verify against official BMC Hydraulic Engineer reports before operational use.',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('WaterSource', waterSourceSchema);
