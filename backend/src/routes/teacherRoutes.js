import express from 'express';
import {
  getTeachers,
  getBadgeRules,
  getTeacherById,
  updateTeacherProfile,
  adminUpdateTeacherProfile,
  getTeacherAvailability,
  setTeacherAvailability,
  getTeacherDashboardStats,
} from '../controllers/teacherController.js';
import { protect, optionalProtect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';
import { requireApprovedTeacher } from '../middleware/requireApprovedTeacher.js';

const router = express.Router();

router.get('/', getTeachers);
router.get('/badges', getBadgeRules);
router.get('/dashboard-stats', protect, authorize('teacher'), getTeacherDashboardStats);
router.put('/profile', protect, authorize('teacher'), updateTeacherProfile);
router.put('/:teacherId/admin-update', protect, authorize('admin'), adminUpdateTeacherProfile);
router.route('/availability')
  .get(protect, authorize('teacher'), getTeacherAvailability)
  .post(protect, authorize('teacher'), requireApprovedTeacher, setTeacherAvailability);

router.get('/:id', optionalProtect, getTeacherById);
router.get('/:teacherId/availability', getTeacherAvailability);

export default router;
