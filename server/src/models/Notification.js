import mongoose from 'mongoose';

const channelStateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['pending', 'accepted', 'delivered', 'failed', 'disabled', 'not_configured'],
      default: 'disabled',
    },
    providerId: { type: String, default: '' },
    error: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    lastAttemptAt: { type: Date, default: null },
  },
  { _id: false }
);

const notificationSchema = new mongoose.Schema(
  {
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['complaint', 'alert', 'quality', 'weather', 'system'],
      default: 'system',
      index: true,
    },
    eventKey: { type: String, default: '', index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    language: { type: String, enum: ['en', 'hi', 'mr'], default: 'en' },
    link: { type: String, default: '/notifications' },
    readAt: { type: Date, default: null, index: true },
    channels: {
      inApp: {
        status: { type: String, default: 'delivered' },
      },
      email: { type: channelStateSchema, default: () => ({ status: 'disabled' }) },
      sms: { type: channelStateSchema, default: () => ({ status: 'disabled' }) },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Notification', notificationSchema);
