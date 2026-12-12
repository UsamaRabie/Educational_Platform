import express from 'express';
import {
  getSessionByRoomId,
  joinSession,
  leaveSession,
  getActiveLiveSessions,
} from '../controllers/liveSessionController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

router.get('/room/:roomId', protect, getSessionByRoomId);
router.post('/room/:roomId/join', protect, joinSession);
router.post('/room/:roomId/leave', protect, leaveSession);
router.get('/active', protect, authorize('admin'), getActiveLiveSessions);

export default router;
