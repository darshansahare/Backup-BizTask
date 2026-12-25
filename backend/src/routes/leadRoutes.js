import express from 'express';
import { changeLeadStage, createLead, listLeads, sendLeadOnboardingInvitation, updateLead } from '../controllers/leadController.js';
import { requireAdminOrSuperAdmin, verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();
router.use(verifyToken, requireAdminOrSuperAdmin);
router.get('/', listLeads);
router.post('/', createLead);
router.patch('/:id', updateLead);
router.patch('/:id/stage', changeLeadStage);
router.post('/:id/onboarding-invitation', sendLeadOnboardingInvitation);
export default router;
