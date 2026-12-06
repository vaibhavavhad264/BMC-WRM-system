import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { initProductionReference } from './seedData.js';

dotenv.config();

async function run() {
  await connectDB();
  const res = await initProductionReference();
  console.log('Production reference check finished:', res.mode);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Production initialization failed:', err);
  process.exit(1);
});
