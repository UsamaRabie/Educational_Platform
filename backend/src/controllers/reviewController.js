import { Review } from '../models/Review.js';
import { Booking } from '../models/Booking.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { Notification } from '../models/Notification.js';

// @desc Submit a review for a completed lesson
// @route POST /api/reviews
export const createReview = async (req, res, next) => {
  try {
    const { bookingId, rating, comment } = req.body;
    const studentId = req.user._id;

    if (!bookingId || !rating || !comment) {
      return res.status(400).json({
        success: false,
        message: 'جميع حقول التقييم مطلوبة / All review fields are required',
      });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (String(booking.studentId) !== String(studentId)) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بتقييم هذا الدرس / You are not authorized to review this lesson',
      });
    }

    if (booking.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'يمكن تقييم الدروس المكتملة فقط / Can only review completed lessons',
      });
    }

    // Check if already reviewed
    const existing = await Review.findOne({ bookingId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'تم تقييم هذا الدرس مسبقاً / Lesson has already been reviewed',
      });
    }

    const review = await Review.create({
      bookingId,
      studentId,
      teacherId: booking.teacherId,
      rating: Number(rating),
      comment,
    });

    booking.hasReview = true;
    await booking.save();

    // Recalculate teacher average rating
    const allReviews = await Review.find({ teacherId: booking.teacherId });
    const avgRating = allReviews.reduce((acc, curr) => acc + curr.rating, 0) / allReviews.length;

    await TeacherProfile.findOneAndUpdate(
      { userId: booking.teacherId },
      {
        rating: Number(avgRating.toFixed(1)),
        totalReviews: allReviews.length,
      }
    );

    // Notify teacher
    const reviewNotif = await Notification.create({
      recipientId: booking.teacherId,
      senderId: studentId,
      title: { ar: 'تقييم جديد لدرسك! ⭐', en: 'New Lesson Review! ⭐' },
      message: {
        ar: `حصلت على تقييم ${rating} نجوم من الطالب ${req.user.name}`,
        en: `Received a ${rating}-star review from student ${req.user.name}`,
      },
      type: 'lesson',
      link: '/teacher/reviews',
    });

    if (req.io) {
      req.io.to(`user_${booking.teacherId}`).emit('new_notification', reviewNotif);
    }

    res.status(201).json({
      success: true,
      message: 'شكراً لتقييمك! تم حفظ المراجعة بنجاح / Thank you! Review submitted successfully',
      data: review,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get reviews for teacher
// @route GET /api/reviews/teacher/:teacherId
export const getTeacherReviews = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 100);

    const reviews = await Review.find({ teacherId: req.params.teacherId })
      .populate('studentId', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(limit);

    res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews,
    });
  } catch (error) {
    next(error);
  }
};
