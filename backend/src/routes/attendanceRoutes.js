import express from 'express';
import {
  checkIn,
  checkOut,
  correctAttendanceRecord,
  createHoliday,
  createLeaveRequest,
  deleteHoliday,
  exportAttendanceReport,
  getAttendanceSelfie,
  getMyAttendance,
  listAuthorizedAttendance,
  listHolidays,
  reconcileAbsences,
  updateLeaveRequestStatus,
  verifyOfficeCheckIn,
} from '../controllers/attendanceController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken);

router.get('/me', getMyAttendance);
router.get('/export', exportAttendanceReport);
router.get('/selfie/:selfieId', getAttendanceSelfie);
router.post('/verify-office', verifyOfficeCheckIn);
router.post('/check-in', checkIn);
router.post('/check-out', checkOut);
router.get('/', listAuthorizedAttendance);
router.post('/correct', correctAttendanceRecord);
router.post('/reconcile-absences', reconcileAbsences);
router.get('/holidays', listHolidays);
router.post('/holidays', createHoliday);
router.delete('/holidays/:id', deleteHoliday);
router.post('/leave-requests', createLeaveRequest);
router.patch('/leave-requests/:id', updateLeaveRequestStatus);

export default router;
