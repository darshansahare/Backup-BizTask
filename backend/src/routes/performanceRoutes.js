import express from 'express';
import { exportTeamAnalytics, getLeaderboard, getMyPerformance } from '../controllers/performanceController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken);

router.get('/leaderboard', getLeaderboard);
router.get('/me', getMyPerformance);
router.post('/team-export', exportTeamAnalytics);

export default router;
