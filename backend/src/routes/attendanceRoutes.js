import express from 'express';
import {
  checkIn,
  checkOut,
  createLeaveRequest,
  exportAttendanceReport,
  getAttendanceSelfie,
  getMyAttendance,
  listAuthorizedAttendance,
  updateLeaveRequestStatus,
} from '../controllers/attendanceController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken);

router.get('/me', getMyAttendance);
router.get('/export', exportAttendanceReport);
router.get('/selfie/:selfieId', getAttendanceSelfie);
router.post('/check-in', checkIn);
router.post('/check-out', checkOut);
router.get('/', listAuthorizedAttendance);
router.post('/leave-requests', createLeaveRequest);
router.patch('/leave-requests/:id', updateLeaveRequestStatus);

export default router;
