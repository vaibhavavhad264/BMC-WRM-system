import mongoose from 'mongoose';

const integrationLogSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: ['open-meteo', 'brevo', 'twilio'],
      required: true,
      unique: true,
    },
    lastSuccessAt: { type: Date, default: null },
    lastNotificationAt: { type: Date, default: null },
    lastErrorAt: { type: Date, default: null },
    smsAttemptedCount: { type: Number, default: 0 },
    smsAcceptedCount: { type: Number, default: 0 },
    smsEstimatedSegments: { type: Number, default: 0 },
    smsDailyDate: { type: String, default: '' },
    smsDailyCount: { type: Number, default: 0 },
    recentErrors: [
      {
        message: String,
        occurredAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model('IntegrationLog', integrationLogSchema);
