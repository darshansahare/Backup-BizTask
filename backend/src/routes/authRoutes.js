
import express from 'express';
import {
  login,
  changePassword,
  getCurrentUser,
} from '../controllers/authController.js';

import { verifyToken } from '../middleware/authMiddleware.js';
import { setupAccountPassword } from '../controllers/passwordSetupController.js';

const router = express.Router();

router.post('/login', login);
router.post('/setup-password', setupAccountPassword);
router.get('/me', verifyToken, getCurrentUser);
router.post('/change-password', verifyToken, changePassword);
export default router;
