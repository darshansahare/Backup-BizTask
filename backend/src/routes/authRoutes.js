
import express from 'express';
import {
  login,
  changePassword,
  deletePortalUser,
  getCurrentUser,
  listPortalUsers,
} from '../controllers/authController.js';

import { requireAdminOrSuperAdmin, verifyToken } from '../middleware/authMiddleware.js';
import { setupAccountPassword } from '../controllers/passwordSetupController.js';

const router = express.Router();

router.post('/login', login);
router.post('/setup-password', setupAccountPassword);
router.get('/me', verifyToken, getCurrentUser);
router.post('/change-password', verifyToken, changePassword);
router.get('/users', verifyToken, requireAdminOrSuperAdmin, listPortalUsers);
router.delete('/users/:id', verifyToken, requireAdminOrSuperAdmin, deletePortalUser);
export default router;
