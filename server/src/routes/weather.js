import express from 'express';
import { getMumbaiWeather, getReservoirWeather } from '../services/weatherService.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

// GET /api/weather/mumbai
router.get('/mumbai', async (_req, res, next) => {
  try {
    const weather = await getMumbaiWeather();
    res.json(weather);
  } catch (err) {
    next(err);
  }
});

// GET /api/weather/reservoirs
router.get('/reservoirs', async (_req, res, next) => {
  try {
    const data = await getReservoirWeather();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// POST /api/weather/refresh (Officer / Admin)
router.post('/refresh', requireAuth, requireRole('officer', 'admin'), async (_req, res, next) => {
  try {
    const [mumbai, reservoirs] = await Promise.all([
      getMumbaiWeather({ forceRefresh: true }),
      getReservoirWeather({ forceRefresh: true }),
    ]);
    res.json({ mumbai, reservoirs });
  } catch (err) {
    next(err);
  }
});

export default router;
