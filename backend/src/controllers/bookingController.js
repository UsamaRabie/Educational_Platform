import { Booking } from '../models/Booking.js';
import { LiveSession } from '../models/LiveSession.js';
import { Notification } from '../models/Notification.js';
import { checkSlotAvailability } from '../services/bookingService.js';
import { calculateLessonPrice } from '../services/pricingEngine.js';
import { creditTeacherWallet } from '../services/walletService.js';
import { logAudit } from '../services/auditService.js';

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
      durationMinutes: Number(durationMinutes) || 60,
    });

    const bookingReference = `ALM-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const meetingRoomId = `room-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    // 3. Create booking with snapshot of financial terms
    const booking = await Booking.create({
      bookingReference,
      studentId,
      teacherId,
      stageId,
      gradeId: gradeId || null,
      courseId,
      pricingRuleId: pricing.pricingRuleId,
      lessonDate: new Date(lessonDate),
      startTime,
      endTime,
      durationMinutes: Number(durationMinutes) || 60,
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
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status === 'completed' || booking.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'لا يمكن إلغاء درس مكتمل أو ملغي مسبقاً / Cannot cancel a completed or already cancelled lesson',
      });
    }

    booking.status = 'cancelled';
    booking.cancellationReason = reason || 'تم الإلغاء من قبل المستخدم';
    booking.cancelledBy = req.user._id;
    booking.cancelledAt = new Date();
    await booking.save();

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
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status === 'completed') {
      return res.status(200).json({ success: true, message: 'Booking already completed', data: booking });
    }

    booking.status = 'completed';
    await booking.save();

    // Update live session status
    await LiveSession.findOneAndUpdate(
      { bookingId: booking._id },
      { status: 'completed', actualEndTime: new Date() }
    );

    // Credit teacher wallet & create immutable financial transaction
    await creditTeacherWallet(booking._id);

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
    const booking = await Booking.findById(req.params.id)
      .populate('studentId', 'name avatar email phone')
      .populate('teacherId', 'name avatar email phone')
      .populate('courseId', 'name code');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'طلب الحجز غير موجود / Booking not found' });
    }

    const isTeacher = String(booking.teacherId._id) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isTeacher && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بقبول هذا الحجز / Unauthorized to accept this booking',
      });
    }

    if (booking.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'لا يمكن قبول طلب حجز غير معلق / Booking is not pending',
      });
    }

    booking.status = 'confirmed';
    await booking.save();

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
    const { reason } = req.body;
    const booking = await Booking.findById(req.params.id)
      .populate('studentId', 'name avatar email phone')
      .populate('teacherId', 'name avatar email phone')
      .populate('courseId', 'name code');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'طلب الحجز غير موجود / Booking not found' });
    }

    const isTeacher = String(booking.teacherId._id) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isTeacher && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك برفض هذا الحجز / Unauthorized to reject this booking',
      });
    }

    if (booking.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'لا يمكن رفض طلب حجز تم تأكيده أو إلغاؤه مسبقاً',
      });
    }

    booking.status = 'cancelled';
    booking.cancellationReason = reason || 'اعتذار المعلم عن الموعد';
    booking.cancelledBy = req.user._id;
    booking.cancelledAt = new Date();
    await booking.save();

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
