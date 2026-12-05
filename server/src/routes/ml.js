import express from 'express';
import { getDemandForecast, getMlModelInfo, getShortagePrediction } from '../services/mlService.js';

const router = express.Router();

// GET /api/ml/shortage-risk
router.get('/shortage-risk', async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const data = await getShortagePrediction({ forceRefresh });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// GET /api/ml/demand-forecast
router.get('/demand-forecast', async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const data = await getDemandForecast({ forceRefresh });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// GET /api/ml/model-info
router.get('/model-info', async (_req, res, next) => {
  try {
    const data = await getMlModelInfo();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
