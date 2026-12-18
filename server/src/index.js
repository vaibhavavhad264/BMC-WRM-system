import dns from 'node:dns';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import { ensureSeeded } from './seed/seedData.js';
import { createApp } from './app.js';
import { ensureMlServiceRunning } from './services/mlService.js';

// Prefer IPv4 DNS resolution to prevent IPv6 connect timeouts in cloud containers
dns.setDefaultResultOrder('ipv4first');
dotenv.config();

const app = createApp();
const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await ensureSeeded();
  app.listen(PORT, () => {
    console.log(`Mumbai WRMS server running on http://localhost:${PORT}`);
    // Delay slightly so concurrently/npm run ml binds first when both start together
    ensureMlServiceRunning({ initialDelayMs: 900 }).catch(() => {});
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
