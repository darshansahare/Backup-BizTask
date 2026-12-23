import express from 'express';
import { createMeeting, deleteMeeting, getMeeting, getMeetingDashboardMetrics, getMeetingParticipants, getMeetings, updateMeeting, updateMeetingParticipants, updateMeetingStatus } from '../controllers/meetingController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();
router.use(verifyToken);
router.get('/', getMeetings);
router.post('/', createMeeting);
router.get('/dashboard/metrics', getMeetingDashboardMetrics);
router.get('/participants', getMeetingParticipants);
router.get('/:id', getMeeting);
router.put('/:id', updateMeeting);
router.delete('/:id', deleteMeeting);
router.patch('/:id/status', updateMeetingStatus);
router.patch('/:id/participants', updateMeetingParticipants);
export default router;
