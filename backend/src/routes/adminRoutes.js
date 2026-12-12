import express from 'express';
import {
  getAdminDashboardStats,
  getAdminAnalytics,
  getTeacherApplications,
  reviewTeacherApplication,
  getAllUsers,
  updateUserStatus,
  updateUser,
  deleteUser,
  getAllBookings,
  updateBooking,
  deleteBooking,
  getAuditLogs,
} from '../controllers/adminController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/dashboard-stats', getAdminDashboardStats);
router.get('/analytics', getAdminAnalytics);
router.get('/teacher-applications', getTeacherApplications);
router.put('/teacher-applications/:id/review', reviewTeacherApplication);
router.get('/users', getAllUsers);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);
router.put('/users/:id/status', updateUserStatus);
router.get('/bookings', getAllBookings);
router.put('/bookings/:id', updateBooking);
router.delete('/bookings/:id', deleteBooking);
router.get('/audit-logs', getAuditLogs);

export default router;
