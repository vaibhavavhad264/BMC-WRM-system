import mongoose from 'mongoose';

const wardSchema = new mongoose.Schema(
  {
    wardCode: { type: String, required: true, unique: true, trim: true },
    wardName: { type: String, required: true, trim: true },
    localities: { type: String, default: '' },
    adminZoneCode: { type: String, required: true, trim: true },
    centroid: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Ward', wardSchema);
