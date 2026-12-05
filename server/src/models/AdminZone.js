import mongoose from 'mongoose';

const adminZoneSchema = new mongoose.Schema(
  {
    zoneCode: { type: String, required: true, unique: true, trim: true },
    zoneName: { type: String, required: true, trim: true },
    wardCodes: [{ type: String, trim: true }],
    notes: {
      type: String,
      default: 'Configurable civic administrative zone mapping (not a hydraulic distribution zone).',
    },
  },
  { timestamps: true }
);

export default mongoose.model('AdminZone', adminZoneSchema);
