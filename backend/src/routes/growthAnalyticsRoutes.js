import express from 'express';
import {
  createClientGrowthMetric,
  getGrowthAnalytics,
  listClientGrowthMetrics,
  updateClientGrowthMetric,
} from '../controllers/growthAnalyticsController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();
router.use(verifyToken);
router.get('/', getGrowthAnalytics);
router.get('/metrics', listClientGrowthMetrics);
router.post('/metrics', createClientGrowthMetric);
router.put('/metrics/:id', updateClientGrowthMetric);
export default router;
