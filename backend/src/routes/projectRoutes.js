import express from 'express';
import {
  archiveProject,
  createProject,
  listProjects,
  updateProject,
} from '../controllers/projectController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken);

router.get('/', listProjects);
router.post('/', createProject);
router.put('/:id', updateProject);
router.patch('/:id/archive', archiveProject);

export default router;
