import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import {
  approveClientWorkRequest,
  createClientWorkRequest,
  deleteClientWorkRequest,
  getClientWorkRequest,
  listAdminClientWorkRequests,
  listClientWorkRequests,
  listScopedClientWorkRequests,
  rejectClientWorkRequest,
  updateClientWorkRequest,
} from '../controllers/clientWorkRequestController.js';

const router = express.Router();

const requireClient = (req, res, next) =>
  req.user?.role === 'client'
    ? next()
    : res.status(403).json({ success: false, message: 'Client access is required.' });

const requireAdminOrSuperAdmin = (req, res, next) =>
  ['super_admin', 'admin'].includes(req.user?.role)
    ? next()
    : res.status(403).json({ success: false, message: 'Admin or Super Admin access is required.' });

router.use(verifyToken);

// Admin / Super Admin queue routes (registered before /:id)
router.get('/admin', requireAdminOrSuperAdmin, listAdminClientWorkRequests);
router.get('/scoped', listScopedClientWorkRequests);
router.patch('/:id/approve', requireAdminOrSuperAdmin, approveClientWorkRequest);
router.patch('/:id/reject', requireAdminOrSuperAdmin, rejectClientWorkRequest);

// Client submission & management routes
router.get('/', requireClient, listClientWorkRequests);
router.post('/', requireClient, createClientWorkRequest);
router.get('/:id', getClientWorkRequest);
router.put('/:id', requireClient, updateClientWorkRequest);
router.delete('/:id', requireClient, deleteClientWorkRequest);

export default router;
