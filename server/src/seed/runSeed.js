import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import { ensureSeeded } from './seedData.js';

dotenv.config();

async function run() {
  try {
    await connectDB();
    const res = await ensureSeeded();
    console.log(res.message);
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

run();
