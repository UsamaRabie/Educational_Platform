import express from 'express';
import { createReview, getTeacherReviews } from '../controllers/reviewController.js';
import { protect } from '../middleware/auth.js';
import { authorize } from '../middleware/roleCheck.js';

const router = express.Router();

router.post('/', protect, authorize('student'), createReview);
router.get('/teacher/:teacherId', getTeacherReviews);

export default router;
