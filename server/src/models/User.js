import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['citizen', 'officer', 'admin'],
      default: 'citizen',
      required: true,
    },
    phone: { type: String, trim: true, default: '' },
    smsConsent: { type: Boolean, default: false },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi', 'mr'],
      default: 'en',
    },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      alerts: { type: Boolean, default: true },
    },
    assignedZones: [{ type: String, trim: true }],
    assignedWards: [{ type: String, trim: true }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    phone: this.phone || '',
    smsConsent: Boolean(this.smsConsent),
    preferredLanguage: this.preferredLanguage || 'en',
    notificationPreferences: {
      inApp: this.notificationPreferences?.inApp ?? true,
      email: this.notificationPreferences?.email ?? true,
      sms: this.notificationPreferences?.sms ?? false,
      alerts: this.notificationPreferences?.alerts ?? true,
    },
    assignedZones: this.assignedZones || [],
    assignedWards: this.assignedWards || [],
    active: this.active,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);
