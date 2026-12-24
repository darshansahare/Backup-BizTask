import express from 'express';
import {
  acknowledgeClientFeedback,
  createClientFeedback,
  exportReviewReport,
  listClientFeedback,
  listDailyReportReviews,
  saveDailyReportReview,
} from '../controllers/reviewReportController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();
router.use(verifyToken);
router.get('/daily', listDailyReportReviews);
router.get('/export', exportReviewReport);
router.put('/daily/:reportId', saveDailyReportReview);
router.get('/client-feedback', listClientFeedback);
router.post('/client-feedback', createClientFeedback);
router.patch('/client-feedback/:id/acknowledge', acknowledgeClientFeedback);
export default router;
