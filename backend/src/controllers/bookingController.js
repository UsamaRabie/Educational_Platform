import { Booking } from '../models/Booking.js';
import { LiveSession } from '../models/LiveSession.js';
import { Notification } from '../models/Notification.js';
import { checkSlotAvailability } from '../services/bookingService.js';
import { calculateLessonPrice } from '../services/pricingEngine.js';
import { logAudit } from '../services/auditService.js';
import { completeLesson, COMPLETABLE_BOOKING_STATUSES } from '../services/lessonCompletion.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { Course } from '../models/Course.js';
import { Grade } from '../models/Grade.js';
import { EducationalStage } from '../models/EducationalStage.js';
import { User } from '../models/User.js';
import { isValidObjectId, isTimeString, timeToMinutes, parseDateOnly } from '../middleware/validate.js';

const LESSON_DURATION_MINUTES = 60;

const isBookingParty = (booking, user) => {
  const userId = String(user._id);
  return (
    user.role === 'admin' ||
    String(booking.studentId) === userId ||
    String(booking.teacherId) === userId
  );
};

// @desc Create a new lesson booking
// @route POST /api/bookings
export const createBooking = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const { teacherId, stageId, gradeId, courseId, lessonDate, startTime, endTime, durationMinutes, studentNotes } =
      req.body;

    if (!teacherId || !stageId || !courseId || !lessonDate || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'جميع بيانات الحجز مطلوبة / All booking fields are required',
      });
    }

    if (!isValidObjectId(teacherId) || !isValidObjectId(stageId) || !isValidObjectId(courseId)) {
      return res.status(400).json({
        success: false,
        message: 'معرّفات غير صالحة / Invalid identifiers',
      });
    }

    if (!isTimeString(startTime) || !isTimeString(endTime)) {
      return res.status(400).json({
        success: false,
        message: 'صيغة الوقت غير صالحة، استخدم HH:MM / Invalid time format, expected HH:MM',
      });
    }

    // One lesson = one hour. Duration is fixed by the platform, not by the request.
    if (timeToMinutes(endTime) - timeToMinutes(startTime) !== LESSON_DURATION_MINUTES) {
      return res.status(400).json({
        success: false,
        message: 'مدة الحصة ساعة واحدة فقط / A lesson is exactly 60 minutes',
      });
    }

    if (durationMinutes !== undefined && Number(durationMinutes) !== LESSON_DURATION_MINUTES) {
      return res.status(400).json({
        success: false,
        message: 'مدة الحصة ساعة واحدة فقط / A lesson is exactly 60 minutes',
      });
    }

    // The course and grade must belong to the requested stage, otherwise the
    // price could be taken from an unrelated (cheaper) stage.
    const [stage, course, grade] = await Promise.all([
      EducationalStage.findById(stageId).select('_id'),
      Course.findById(courseId).select('stageId'),
      gradeId ? Grade.findById(gradeId).select('stageId') : Promise.resolve(null),
    ]);

    if (!stage || !course) {
      return res.status(400).json({
        success: false,
        message: 'المرحلة أو المقرر غير موجود / Unknown stage or course',
      });
    }

    if (String(course.stageId) !== String(stageId)) {
      return res.status(400).json({
        success: false,
        message: 'المقرر لا ينتمي إلى هذه المرحلة / The course does not belong to this stage',
      });
    }

    if (gradeId && (!grade || String(grade.stageId) !== String(stageId))) {
      return res.status(400).json({
        success: false,
        message: 'الصف لا ينتمي إلى هذه المرحلة / The grade does not belong to this stage',
      });
    }

    // The teacher must exist, be an approved teacher, and their account must be
    // active (a suspended teacher cannot receive new bookings).
    const [teacherProfile, teacherAccount] = await Promise.all([
      TeacherProfile.findOne({ userId: teacherId }).select('isApproved'),
      User.findById(teacherId).select('role status'),
    ]);

    if (
      !teacherProfile ||
      !teacherProfile.isApproved ||
      !teacherAccount ||
      teacherAccount.role !== 'teacher' ||
      teacherAccount.status !== 'active'
    ) {
      return res.status(403).json({
        success: false,
        message: 'هذا المعلم غير متاح للحجز حالياً / This teacher is not available for booking',
      });
    }

    // 1. Conflict detection & availability check
    const availabilityCheck = await checkSlotAvailability({
      teacherId,
      lessonDate,
      startTime,
      endTime,
    });

    if (!availabilityCheck.available) {
      return res.status(400).json({
        success: false,
        message: availabilityCheck.reason,
      });
    }

    // 2. Server-side price calculation
    const pricing = await calculateLessonPrice({
      stageId,
      gradeId,
      courseId,
      durationMinutes: LESSON_DURATION_MINUTES,
    });

    const bookingReference = `ALM-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const meetingRoomId = `room-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    // 3. Create booking with snapshot of financial terms
    let booking;
    try {
      booking = await Booking.create({
        bookingReference,
        studentId,
        teacherId,
        stageId,
        gradeId: gradeId || null,
        courseId,
        pricingRuleId: pricing.pricingRuleId,
        lessonDate: parseDateOnly(lessonDate),
        startTime,
        endTime,
        durationMinutes: LESSON_DURATION_MINUTES,
        price: pricing.price,
        platformCommissionRate: pricing.platformCommissionRate,
        platformCommissionAmount: pricing.platformCommissionAmount,
        teacherEarning: pricing.teacherEarning,
        currency: pricing.currency,
        status: 'pending',
        meetingRoomId,
        studentNotes: studentNotes || '',
        isPaid: true,
      });
    } catch (createError) {
      if (createError && createError.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'تم حجز هذا الموعد للتو، يرجى اختيار موعد آخر / This slot was just booked, please pick another time',
        });
      }
      throw createError;
    }

    // 4. Initialize LiveSession room
    await LiveSession.create({
      bookingId: booking._id,
      roomId: meetingRoomId,
      teacherId,
      studentId,
      status: 'scheduled',
    });

    // 5. Create notifications & emit real-time alert
    const notif = await Notification.create({
      recipientId: teacherId,
      senderId: studentId,
      title: {
        ar: 'طلب حجز درس خصوصي جديد بانتظار موافقتك 🔔',
        en: 'New Lesson Booking Request Awaiting Approval 🔔',
      },
      message: {
        ar: `قام الطالب ${req.user.name} بطلب حجز درس في تاريخ ${new Date(lessonDate).toLocaleDateString('ar-SA')} الساعة ${startTime}. يرجى مراجعة الطلب والموافقة عليه أو رفضه.`,
        en: `Student ${req.user.name} requested a lesson on ${new Date(lessonDate).toLocaleDateString()} at ${startTime}. Please approve or decline.`,
      },
      type: 'booking',
      link: `/teacher/lessons`,
    });

    if (req.io) {
      req.io.to(`user_${teacherId}`).emit('new_notification', notif);
      req.io.to(`user_${teacherId}`).emit('booking_status_updated', { bookingId: booking._id, status: 'pending' });
    }

    await logAudit({
      actorId: studentId,
      action: 'CREATE_BOOKING',
      targetType: 'Booking',
      targetId: booking._id,
      details: { bookingReference, teacherId, price: pricing.price },
      req,
    });

    res.status(201).json({
      success: true,
      message: 'تم إرسال طلب حجز الدرس للمعلم بنجاح بانتظار موافقته! / Lesson booking requested successfully!',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get bookings for logged in user (student or teacher)
// @route GET /api/bookings/my
export const getMyBookings = async (req, res, next) => {
  try {
    const { status, timeframe } = req.query;
    const filter = {};

    if (req.user.role === 'teacher') {
      filter.teacherId = req.user._id;
    } else if (req.user.role === 'student') {
      filter.studentId = req.user._id;
    }

    if (status) {
      filter.status = status;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (timeframe === 'upcoming') {
      filter.lessonDate = { $gte: today };
      if (!status) filter.status = { $in: ['confirmed', 'pending', 'in_progress'] };
    } else if (timeframe === 'past') {
      filter.$or = [{ lessonDate: { $lt: today } }, { status: { $in: ['completed', 'cancelled', 'no_show'] } }];
    }

    const bookings = await Booking.find(filter)
      .populate('teacherId', 'name avatar email phone')
      .populate('studentId', 'name avatar email phone')
      .populate('courseId', 'name code')
      .populate('stageId', 'name code')
      .populate('gradeId', 'name')
      .sort({ lessonDate: -1, startTime: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get single booking by ID
// @route GET /api/bookings/:id
export const getBookingById = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('teacherId', 'name avatar email phone bio')
      .populate('studentId', 'name avatar email phone')
      .populate('courseId', 'name code')
      .populate('stageId', 'name code')
      .populate('gradeId', 'name');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // Access authorization check
    const isOwner =
      req.user.role === 'admin' ||
      String(booking.studentId._id) === String(req.user._id) ||
      String(booking.teacherId._id) === String(req.user._id);

    if (!isOwner) {
      return res.status(403).json({ success: false, message: 'Unauthorized to view this booking' });
    }

    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
};

// @desc Cancel booking
// @route PUT /api/bookings/:id/cancel
export const cancelBooking = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const existing = await Booking.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (!isBookingParty(existing, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بإلغاء هذا الحجز / You are not authorized to cancel this booking',
      });
    }

    if (existing.status === 'completed' || existing.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'لا يمكن إلغاء درس مكتمل أو ملغي مسبقاً / Cannot cancel a completed or already cancelled lesson',
      });
    }

    // Single conditional transition: a concurrent complete cannot be overwritten
    // (and a lesson that was just completed can no longer be cancelled).
    const booking = await Booking.findOneAndUpdate(
      { _id: existing._id, status: { $in: COMPLETABLE_BOOKING_STATUSES } },
      {
        $set: {
          status: 'cancelled',
          cancellationReason: reason || 'تم الإلغاء من قبل المستخدم',
          cancelledBy: req.user._id,
          cancelledAt: new Date(),
        },
      },
      { new: true }
    );

    if (!booking) {
      return res.status(409).json({
        success: false,
        message: 'تم تغيير حالة الحجز من طلب آخر / The booking status was changed by another request',
      });
    }

    // Notify the other party
    const notifyRecipient = String(booking.studentId) === String(req.user._id) ? booking.teacherId : booking.studentId;

    const cancelNotif = await Notification.create({
      recipientId: notifyRecipient,
      senderId: req.user._id,
      title: { ar: 'تم إلغاء حجز الدرس ⚠️', en: 'Lesson Booking Cancelled ⚠️' },
      message: {
        ar: `تم إلغاء الدرس المحدد بتاريخ ${new Date(booking.lessonDate).toLocaleDateString('ar-SA')}. السبب: ${reason || 'غير محدد'}`,
        en: `The lesson on ${new Date(booking.lessonDate).toLocaleDateString()} was cancelled. Reason: ${reason || 'Not specified'}`,
      },
      type: 'booking',
      link: '/student/lessons',
    });

    if (req.io) {
      req.io.to(`user_${notifyRecipient}`).emit('new_notification', cancelNotif);
    }

    res.status(200).json({
      success: true,
      message: 'تم إلغاء الحجز بنجاح / Booking cancelled successfully',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Complete booking (Triggered by session end or teacher)
// @route PUT /api/bookings/:id/complete
export const completeBooking = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'معرّف الحجز غير صالح / Invalid booking id' });
    }

    const existing = await Booking.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // Only the student, the teacher of the booking, or an admin may complete it.
    if (!isBookingParty(existing, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بإتمام هذا الحجز / You are not authorized to complete this booking',
      });
    }

    if (existing.status === 'completed') {
      return res.status(200).json({ success: true, message: 'Booking already completed', data: existing });
    }

    if (!COMPLETABLE_BOOKING_STATUSES.includes(existing.status)) {
      return res.status(409).json({
        success: false,
        message: `لا يمكن إتمام حجز في حالة (${existing.status}) / Cannot complete a booking in status (${existing.status})`,
      });
    }

    const { booking } = await completeLesson(existing._id);
    if (!booking) {
      // Lost the race against a concurrent cancel/complete request.
      const current = await Booking.findById(req.params.id);
      return res.status(409).json({
        success: false,
        message: 'تم تغيير حالة الحجز من طلب آخر / The booking status was changed by another request',
        data: current,
      });
    }

    // Notify student to review teacher
    const reviewNotif = await Notification.create({
      recipientId: booking.studentId,
      senderId: booking.teacherId,
      title: { ar: 'اكتمل الدرس! شاركنا تقييمك ⭐', en: 'Lesson Completed! Leave a Review ⭐' },
      message: {
        ar: 'نأمل أن تكون قد استفدت من الدرس، يرجى كتابة تقييم وملاحظاتك عن المعلم',
        en: 'We hope your lesson went great! Please leave a review for your teacher.',
      },
      type: 'lesson',
      link: `/student/lessons`,
    });

    if (req.io) {
      req.io.to(`user_${booking.studentId}`).emit('new_notification', reviewNotif);
      req.io.to(`user_${booking.teacherId}`).emit('wallet_updated', { bookingId: booking._id });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'COMPLETE_BOOKING',
      targetType: 'Booking',
      targetId: booking._id,
      details: { bookingReference: booking.bookingReference, status: 'completed' },
      req,
    });

    res.status(200).json({
      success: true,
      message: 'تم إتمام الدرس بنجاح وتحويل المستحقات للمحفظة / Lesson completed and earnings credited',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Accept pending booking by teacher
// @route PUT /api/bookings/:id/accept
export const acceptBooking = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'معرّف الحجز غير صالح / Invalid booking id' });
    }

    const existing = await Booking.findById(req.params.id).select('studentId teacherId status');

    if (!existing) {
      return res.status(404).json({ success: false, message: 'طلب الحجز غير موجود / Booking not found' });
    }

    const isTeacher = String(existing.teacherId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isTeacher && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بقبول هذا الحجز / Unauthorized to accept this booking',
      });
    }

    const accepted = await Booking.findOneAndUpdate(
      { _id: existing._id, status: 'pending' },
      { $set: { status: 'confirmed' } },
      { new: true }
    );

    if (!accepted) {
      return res.status(400).json({
        success: false,
        message: 'لا يمكن قبول طلب حجز غير معلق / Booking is not pending',
      });
    }

    const booking = await Booking.findById(accepted._id)
      .populate('studentId', 'name avatar email phone')
      .populate('teacherId', 'name avatar email phone')
      .populate('courseId', 'name code');

    // Ensure LiveSession room exists
    let session = await LiveSession.findOne({ bookingId: booking._id });
    if (!session) {
      session = await LiveSession.create({
        bookingId: booking._id,
        roomId: booking.meetingRoomId,
        teacherId: booking.teacherId._id,
        studentId: booking.studentId._id,
        status: 'scheduled',
      });
    }

    // Notify Student
    const notif = await Notification.create({
      recipientId: booking.studentId._id,
      senderId: req.user._id,
      title: { ar: 'تمت الموافقة على حجز الدرس! 🎉', en: 'Lesson Booking Approved! 🎉' },
      message: {
        ar: `وافق المعلم ${booking.teacherId?.name} على طلب حجز درسك (${booking.courseId?.name?.ar || 'المقرر'}) بتاريخ ${new Date(booking.lessonDate).toLocaleDateString('ar-SA')} الساعة ${booking.startTime}`,
        en: `Teacher ${booking.teacherId?.name} approved your lesson booking on ${new Date(booking.lessonDate).toLocaleDateString()} at ${booking.startTime}`,
      },
      type: 'booking',
      link: '/student/lessons',
    });

    if (req.io) {
      req.io.to(`user_${booking.studentId._id}`).emit('new_notification', notif);
      req.io.to(`user_${booking.studentId._id}`).emit('booking_status_updated', { bookingId: booking._id, status: 'confirmed' });
      req.io.to(`user_${booking.teacherId._id}`).emit('booking_status_updated', { bookingId: booking._id, status: 'confirmed' });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'ACCEPT_BOOKING',
      targetType: 'Booking',
      targetId: booking._id,
      details: { bookingReference: booking.bookingReference, status: 'confirmed' },
      req,
    });

    res.status(200).json({
      success: true,
      message: 'تم قبول طلب الحجز وتأكيد الموعد بنجاح! 🎉',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Reject pending booking by teacher
// @route PUT /api/bookings/:id/reject
export const rejectBooking = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'معرّف الحجز غير صالح / Invalid booking id' });
    }

    const { reason } = req.body;
    const existing = await Booking.findById(req.params.id).select('studentId teacherId status');

    if (!existing) {
      return res.status(404).json({ success: false, message: 'طلب الحجز غير موجود / Booking not found' });
    }

    const isTeacher = String(existing.teacherId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isTeacher && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك برفض هذا الحجز / Unauthorized to reject this booking',
      });
    }

    const rejected = await Booking.findOneAndUpdate(
      { _id: existing._id, status: 'pending' },
      {
        $set: {
          status: 'cancelled',
          cancellationReason: reason || 'اعتذار المعلم عن الموعد',
          cancelledBy: req.user._id,
          cancelledAt: new Date(),
        },
      },
      { new: true }
    );

    if (!rejected) {
      return res.status(400).json({
        success: false,
        message: 'لا يمكن رفض طلب حجز تم تأكيده أو إلغاؤه مسبقاً',
      });
    }

    const booking = await Booking.findById(rejected._id)
      .populate('studentId', 'name avatar email phone')
      .populate('teacherId', 'name avatar email phone')
      .populate('courseId', 'name code');

    // Notify Student
    const notif = await Notification.create({
      recipientId: booking.studentId._id,
      senderId: req.user._id,
      title: { ar: 'اعتذار عن موعد الحجز ⚠️', en: 'Lesson Booking Declined ⚠️' },
      message: {
        ar: `اعتذر المعلم ${booking.teacherId?.name} عن موعد الدرس بتاريخ ${new Date(booking.lessonDate).toLocaleDateString('ar-SA')}. السبب: ${reason || 'المعلم غير متاح في هذا الوقت'}`,
        en: `Teacher ${booking.teacherId?.name} declined the lesson on ${new Date(booking.lessonDate).toLocaleDateString()}. Reason: ${reason || 'Teacher not available'}`,
      },
      type: 'booking',
      link: '/student/lessons',
    });

    if (req.io) {
      req.io.to(`user_${booking.studentId._id}`).emit('new_notification', notif);
      req.io.to(`user_${booking.studentId._id}`).emit('booking_status_updated', { bookingId: booking._id, status: 'cancelled' });
      req.io.to(`user_${booking.teacherId._id}`).emit('booking_status_updated', { bookingId: booking._id, status: 'cancelled' });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'REJECT_BOOKING',
      targetType: 'Booking',
      targetId: booking._id,
      details: { bookingReference: booking.bookingReference, reason },
      req,
    });

    res.status(200).json({
      success: true,
      message: 'تم رفض طلب الحجز وإشعار الطالب بنجاح',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};
