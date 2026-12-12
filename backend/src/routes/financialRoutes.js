import express from 'express';
import {
  getAdminFinancialOverview,
  getMyTeacherWallet,
  requestPayout,
  getPayouts,
  processPayout,
  rejectPayout,
} from '../controllers/financialController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

// Admin
router.get('/admin-overview', protect, authorize('admin'), getAdminFinancialOverview);
router.get('/payouts', protect, authorize('admin'), getPayouts);
router.put('/payouts/:id/process', protect, authorize('admin'), processPayout);
router.put('/payouts/:id/reject', protect, authorize('admin'), rejectPayout);

// Teacher
router.get('/my-wallet', protect, authorize('teacher'), getMyTeacherWallet);
router.post('/request-payout', protect, authorize('teacher'), requestPayout);

export default router;
