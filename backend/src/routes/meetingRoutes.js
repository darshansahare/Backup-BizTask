import express from 'express';
import {
  createMeeting,
  deleteMeeting,
  deleteMeetingAttachment,
  downloadMeetingAttachment,
  getMeeting,
  getMeetingDashboardMetrics,
  getMeetingParticipants,
  getMeetings,
  updateMeeting,
  updateMeetingParticipants,
  updateMeetingStatus,
  uploadMeetingAttachment,
} from '../controllers/meetingController.js';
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
router.post(
  '/:id/attachments',
  express.raw({ type: (req) => !req.is('application/json'), limit: '11mb' }),
  uploadMeetingAttachment,
);
router.get('/:id/attachments/:attachmentId/download', downloadMeetingAttachment);
router.delete('/:id/attachments/:attachmentId', deleteMeetingAttachment);
export default router;
