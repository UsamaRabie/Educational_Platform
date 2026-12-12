import express from 'express';
import {
  getTeachers,
  getTeacherById,
  updateTeacherProfile,
  adminUpdateTeacherProfile,
  getTeacherAvailability,
  setTeacherAvailability,
  getTeacherDashboardStats,
} from '../controllers/teacherController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

router.get('/', getTeachers);
router.get('/dashboard-stats', protect, authorize('teacher'), getTeacherDashboardStats);
router.put('/profile', protect, authorize('teacher'), updateTeacherProfile);
router.put('/:teacherId/admin-update', protect, authorize('admin'), adminUpdateTeacherProfile);
router.route('/availability')
  .get(protect, authorize('teacher'), getTeacherAvailability)
  .post(protect, authorize('teacher'), setTeacherAvailability);

router.get('/:id', getTeacherById);
router.get('/:teacherId/availability', getTeacherAvailability);

export default router;
