import express from 'express';
import { deleteTeam, getMyTeam, listTeams, saveTeam } from '../controllers/teamController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken);

router.get('/', listTeams);
router.get('/my-team', getMyTeam);
router.post('/', saveTeam);
router.put('/:id', saveTeam);
router.patch('/:id', saveTeam);
router.delete('/:id', deleteTeam);

export default router;
