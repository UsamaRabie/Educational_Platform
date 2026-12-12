import express from 'express';
import { getPlatformSettings, updatePlatformSettings } from '../controllers/settingsController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

router.get('/', getPlatformSettings);
router.put('/', protect, authorize('admin'), updatePlatformSettings);

export default router;
