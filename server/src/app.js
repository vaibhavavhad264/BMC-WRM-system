import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import referenceRoutes from './routes/reference.js';
import sourcesRoutes from './routes/sources.js';
import wardRecordsRoutes from './routes/wardRecords.js';
import qualityRoutes from './routes/quality.js';
import complaintsRoutes from './routes/complaints.js';
import analyticsRoutes from './routes/analytics.js';
import alertsRoutes from './routes/alerts.js';
import conservationRoutes from './routes/conservation.js';
import adminRoutes from './routes/admin.js';
import weatherRoutes from './routes/weather.js';
import notificationsRoutes from './routes/notifications.js';
import integrationsRoutes from './routes/integrations.js';
import mlRoutes from './routes/ml.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp({ silent = false } = {}) {
  const app = express();

  // Trust first reverse-proxy hop (Render/Vercel) so express-rate-limit identifies client IPs safely
  app.set('trust proxy', 1);

  const rawOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    process.env.CLIENT_ORIGIN || '',
    process.env.CLIENT_URL || '',
    process.env.APP_BASE_URL || '',
  ]
    .join(',')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const allowedOrigins = new Set(rawOrigins);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, cb) => {
        const normalized = origin ? origin.replace(/\/+$/, '') : '';
        if (!origin || allowedOrigins.has(normalized)) return cb(null, true);
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  if (!silent) app.use(morgan('dev'));
  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

  app.get('/', (_req, res) => {
    res.json({ status: 'ok', service: 'Mumbai WRMS API', health: '/api/health' });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Mumbai WRMS API', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', referenceRoutes);
  app.use('/api', sourcesRoutes);
  app.use('/api/ward-records', wardRecordsRoutes);
  app.use('/api/quality-readings', qualityRoutes);
  app.use('/api/complaints', complaintsRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/alerts', alertsRoutes);
  app.use('/api/conservation-tips', conservationRoutes);
  app.use('/api/admin/integrations', integrationsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/weather', weatherRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/ml', mlRoutes);

  app.use((_req, res) => {
    res.status(404).json({ message: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}
