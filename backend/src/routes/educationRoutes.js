import express from 'express';
import {
  getStages,
  createStage,
  updateStage,
  deleteStage,
  getGrades,
  createGrade,
  updateGrade,
  deleteGrade,
  getCourses,
  createCourse,
  updateCourse,
  deleteCourse,
} from '../controllers/educationController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

// Stages
router.route('/stages').get(getStages).post(protect, authorize('admin'), createStage);
router.route('/stages/:id').put(protect, authorize('admin'), updateStage).delete(protect, authorize('admin'), deleteStage);

// Grades
router.route('/grades').get(getGrades).post(protect, authorize('admin'), createGrade);
router.route('/grades/:id').put(protect, authorize('admin'), updateGrade).delete(protect, authorize('admin'), deleteGrade);

// Courses
router.route('/courses').get(getCourses).post(protect, authorize('admin'), createCourse);
router.route('/courses/:id').put(protect, authorize('admin'), updateCourse).delete(protect, authorize('admin'), deleteCourse);

export default router;
