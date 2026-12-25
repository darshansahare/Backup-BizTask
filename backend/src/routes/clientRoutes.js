import express from 'express';
import { deleteClientRecord, listClientRecords, receiveGoogleFormsOnboardingResponse, resendClientInvite, saveClientRecord } from '../controllers/clientController.js';
import { requireAdminOrSuperAdmin, verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();
router.post('/onboarding/form-response', receiveGoogleFormsOnboardingResponse);
router.use(verifyToken);
router.get('/', (req, res, next) => ['team_lead', 'client'].includes(req.user?.role) ? next() : requireAdminOrSuperAdmin(req, res, next), listClientRecords);
router.use(requireAdminOrSuperAdmin);
router.post('/:id/resend-invite', resendClientInvite);
router.put('/:id', saveClientRecord);
router.delete('/:id', deleteClientRecord);
export default router;
