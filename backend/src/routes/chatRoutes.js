import express from 'express';
import { getChatMessages, sendChatMessage } from '../controllers/chatController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/:bookingId', protect, getChatMessages);
router.post('/:bookingId', protect, sendChatMessage);

export default router;
