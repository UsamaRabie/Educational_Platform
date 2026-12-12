import { User } from '../models/User.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { TeacherApplication } from '../models/TeacherApplication.js';
import { Booking } from '../models/Booking.js';
import { LiveSession } from '../models/LiveSession.js';
import { EducationalStage } from '../models/EducationalStage.js';
import { Course } from '../models/Course.js';
import { AuditLog } from '../models/AuditLog.js';
import { Notification } from '../models/Notification.js';
import { logAudit } from '../services/auditService.js';
import { escapeRegex, parsePagination } from '../middleware/validate.js';

// @desc Admin Dashboard High-Level Statistics
// @route GET /api/admin/dashboard-stats
export const getAdminDashboardStats = async (req, res, next) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalStudents,
      totalApprovedTeachers,
      pendingApplications,
      lessonsToday,
      lessonsThisMonth,
      activeLiveLessons,
      upcomingLessons,
      cancelledLessons,
      financialAggregates,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'teacher', status: 'active' }),
      TeacherApplication.countDocuments({ status: 'pending' }),
      Booking.countDocuments({
        status: 'completed',
        lessonDate: { $gte: startOfToday },
      }),
      Booking.countDocuments({
        status: 'completed',
        lessonDate: { $gte: startOfMonth },
      }),
      LiveSession.countDocuments({ status: 'in_progress' }),
      Booking.countDocuments({
        status: { $in: ['confirmed', 'pending'] },
        lessonDate: { $gte: startOfToday },
      }),
      Booking.countDocuments({ status: 'cancelled' }),
      Booking.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$price' },
            totalTeacherEarnings: { $sum: '$teacherEarning' },
            totalPlatformCommission: { $sum: '$platformCommissionAmount' },
          },
        },
      ]),
    ]);

    const financials = financialAggregates[0] || {
      totalRevenue: 0,
      totalTeacherEarnings: 0,
      totalPlatformCommission: 0,
    };

    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        totalApprovedTeachers,
        pendingApplications,
        lessonsToday,
        lessonsThisMonth,
        activeLiveLessons,
        upcomingLessons,
        cancelledLessons,
        totalRevenue: financials.totalRevenue,
        totalTeacherEarnings: financials.totalTeacherEarnings,
        platformCommission: financials.totalPlatformCommission,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin Detailed Analytics & Charts Data
// @route GET /api/admin/analytics
export const getAdminAnalytics = async (req, res, next) => {
  try {
    const { timeFilter = 'month', startDate, endDate } = req.query;

    let dateQuery = {};
    const now = new Date();

    if (startDate && endDate) {
      dateQuery = { createdAt: { $gte: new Date(startDate), $lte: new Date(endDate) } };
    } else if (timeFilter === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      dateQuery = { createdAt: { $gte: startOfDay } };
    } else if (timeFilter === 'week') {
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - 7);
      dateQuery = { createdAt: { $gte: startOfWeek } };
    } else if (timeFilter === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      dateQuery = { createdAt: { $gte: startOfMonth } };
    } else if (timeFilter === 'last_month') {
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      dateQuery = { createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth } };
    }

    // 1. Lessons monthly trend
    const monthlyLessons = await Booking.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          cancelled: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
          },
          revenue: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$price', 0] },
          },
          commission: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$platformCommissionAmount', 0] },
          },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 },
    ]);

    // 2. Registrations trend
    const registrations = await User.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            role: '$role',
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // 3. Lessons by Educational Stage
    const stageBreakdown = await Booking.aggregate([
      { $match: { ...dateQuery } },
      {
        $group: {
          _id: '$stageId',
          count: { $sum: 1 },
          revenue: { $sum: '$price' },
        },
      },
      {
        $lookup: {
          from: 'educationalstages',
          localField: '_id',
          foreignField: '_id',
          as: 'stage',
        },
      },
      { $unwind: { path: '$stage', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          count: 1,
          revenue: 1,
          name: '$stage.name',
        },
      },
    ]);

    // 4. Lessons by Course
    const courseBreakdown = await Booking.aggregate([
      { $match: { ...dateQuery } },
      {
        $group: {
          _id: '$courseId',
          count: { $sum: 1 },
          revenue: { $sum: '$price' },
        },
      },
      {
        $lookup: {
          from: 'courses',
          localField: '_id',
          foreignField: '_id',
          as: 'course',
        },
      },
      { $unwind: { path: '$course', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          count: 1,
          revenue: 1,
          name: '$course.name',
        },
      },
      { $sort: { count: -1 } },
      { $limit: 7 },
    ]);

    // 5. Most Active Teachers
    const activeTeachers = await Booking.aggregate([
      { $match: { status: 'completed' } },
      {
        $group: {
          _id: '$teacherId',
          lessonsCount: { $sum: 1 },
          totalEarned: { $sum: '$teacherEarning' },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'teacher',
        },
      },
      { $unwind: '$teacher' },
      {
        $project: {
          _id: 1,
          lessonsCount: 1,
          totalEarned: 1,
          name: '$teacher.name',
          avatar: '$teacher.avatar',
          email: '$teacher.email',
        },
      },
      { $sort: { lessonsCount: -1 } },
      { $limit: 5 },
    ]);

    // 6. Overall Completion & Cancellation rates
    const totalBookings = await Booking.countDocuments();
    const completedCount = await Booking.countDocuments({ status: 'completed' });
    const cancelledCount = await Booking.countDocuments({ status: 'cancelled' });
    const inProgressCount = await Booking.countDocuments({ status: 'in_progress' });
    const upcomingCount = await Booking.countDocuments({ status: { $in: ['confirmed', 'pending'] } });

    res.status(200).json({
      success: true,
      data: {
        monthlyLessons,
        registrations,
        stageBreakdown,
        courseBreakdown,
        activeTeachers,
        completionStats: {
          total: totalBookings,
          completed: completedCount,
          cancelled: cancelledCount,
          inProgress: inProgressCount,
          upcoming: upcomingCount,
          completionRate: totalBookings > 0 ? Number(((completedCount / totalBookings) * 100).toFixed(1)) : 0,
          cancellationRate: totalBookings > 0 ? Number(((cancelledCount / totalBookings) * 100).toFixed(1)) : 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get teacher applications for Admin (includes profile completeness and certificates)
// @route GET /api/admin/teacher-applications
export const getTeacherApplications = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 200 });

    const [applications, total] = await Promise.all([
      TeacherApplication.find(filter)
        .populate('userId', 'name email phone avatar status bio')
        .populate('stages')
        .populate('courses')
        .populate('reviewedBy', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      TeacherApplication.countDocuments(filter),
    ]);

    // Attach the teacher profile for this page in a single query instead of one
    // query per application.
    const userIds = applications.map((app) => app.userId?._id).filter(Boolean);
    const profiles = await TeacherProfile.find({ userId: { $in: userIds } })
      .populate('stages')
      .populate('courses');
    const profileByUser = new Map(profiles.map((profile) => [String(profile.userId), profile]));

    const enriched = applications.map((app) => {
      const appObj = app.toObject();
      const profile = profileByUser.get(String(app.userId?._id));

      if (profile) {
        appObj.teacherProfile = profile;
        appObj.isProfileComplete = profile.isProfileComplete;
        appObj.quadrupleName = profile.quadrupleName || appObj.quadrupleName;
        appObj.graduationYear = profile.graduationYear || appObj.graduationYear;
        appObj.dateOfBirth = profile.dateOfBirth || appObj.dateOfBirth;
        appObj.universityDegreeFile = profile.universityDegreeFile || appObj.universityDegreeFile;
        appObj.coursesCertificatesFile = profile.coursesCertificatesFile || appObj.coursesCertificatesFile;
        appObj.skills = profile.skills?.length ? profile.skills : appObj.skills;
      }
      return appObj;
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      total,
      page,
      limit,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Approve or Reject teacher application (Full Admin Power)
// @route PUT /api/admin/teacher-applications/:id/review
export const reviewTeacherApplication = async (req, res, next) => {
  try {
    const { status, rejectionReason, adminNotes } = req.body; // status: 'approved' | 'rejected'

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'الحالة يجب أن تكون إما approved أو rejected',
      });
    }

    const application = await TeacherApplication.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    application.status = status;
    application.reviewDate = new Date();
    application.reviewedBy = req.user._id;
    if (rejectionReason) application.rejectionReason = rejectionReason;
    if (adminNotes) application.adminNotes = adminNotes;
    await application.save();

    // Update User & TeacherProfile
    if (status === 'approved') {
      await User.findByIdAndUpdate(application.userId, { status: 'active' });
      await TeacherProfile.findOneAndUpdate(
        { userId: application.userId },
        { isApproved: true }
      );

      // Send approval notification
      const approvalNotif = await Notification.create({
        recipientId: application.userId,
        senderId: req.user._id,
        title: { ar: 'تهانينا! تم اعتمادك كمعلم في منصة عِلم 🎉', en: 'Congratulations! Teacher Application Approved 🎉' },
        message: {
          ar: 'تم اعتماد حسابك التعليمي بنجاح. أصبحت الآن ظاهراً للطلاب وجاهزاً لاستقبال الحجوزات!',
          en: 'Your teacher account has been approved and is now visible to students!',
        },
        type: 'teacher_application',
        link: '/teacher/dashboard',
      });

      if (req.io) {
        req.io.to(`user_${application.userId}`).emit('new_notification', approvalNotif);
      }
    } else {
      await User.findByIdAndUpdate(application.userId, { status: 'active' });
      await TeacherProfile.findOneAndUpdate({ userId: application.userId }, { isApproved: false });

      // Send rejection notification
      const rejectNotif = await Notification.create({
        recipientId: application.userId,
        senderId: req.user._id,
        title: { ar: 'تحديث بخصوص طلب اعتماد المعلم', en: 'Update on Teacher Application' },
        message: {
          ar: `عذراً، لم يتم اعتماد الطلب في الوقت الحالي. السبب: ${rejectionReason || 'عدم استيفاء الشروط المطلوبة'}. يرجى مراجعة وتحديث ملفك.`,
          en: `Your application could not be approved at this time. Reason: ${rejectionReason || 'Requirements not met'}`,
        },
        type: 'teacher_application',
        link: '/teacher/dashboard',
      });

      if (req.io) {
        req.io.to(`user_${application.userId}`).emit('new_notification', rejectNotif);
      }
    }

    await logAudit({
      actorId: req.user._id,
      action: `TEACHER_APPLICATION_${status.toUpperCase()}`,
      targetType: 'TeacherApplication',
      targetId: application._id,
      details: { teacherId: application.userId, status, rejectionReason },
      req,
    });

    res.status(200).json({
      success: true,
      message: status === 'approved' ? 'تمت الموافقة على المعلم واعتماده بنجاح' : 'تم رفض الطلب بنجاح',
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Manage all users (students, teachers, admins)
// @route GET /api/admin/users
export const getAllUsers = async (req, res, next) => {
  try {
    const { role, status, search } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (search) {
      // Search text is escaped before it reaches the regex engine.
      const safeSearch = escapeRegex(String(search).trim().slice(0, 100));
      const searchRegex = new RegExp(safeSearch, 'i');
      filter.$or = [{ name: searchRegex }, { email: searchRegex }, { phone: searchRegex }];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 200 });

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: users.length,
      total,
      page,
      limit,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin Update User Details (Full Edit CRUD)
// @route PUT /api/admin/users/:id
export const updateUser = async (req, res, next) => {
  try {
    const { name, email, phone, role, status, bio } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) user.name = name;
    if (email) user.email = email.toLowerCase();
    if (phone !== undefined) user.phone = phone;
    if (role) user.role = role;
    if (status) user.status = status;
    if (bio !== undefined) user.bio = bio;

    await user.save();

    await logAudit({
      actorId: req.user._id,
      action: 'ADMIN_UPDATE_USER',
      targetType: 'User',
      targetId: user._id,
      details: req.body,
      req,
    });

    res.status(200).json({
      success: true,
      message: 'تم تحديث بيانات المستخدم بنجاح',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin Delete User (Full CRUD)
// @route DELETE /api/admin/users/:id
export const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Cascade delete related profiles
    await TeacherProfile.findOneAndDelete({ userId: req.params.id });
    await StudentProfile.findOneAndDelete({ userId: req.params.id });
    await TeacherApplication.findOneAndDelete({ userId: req.params.id });

    await logAudit({
      actorId: req.user._id,
      action: 'ADMIN_DELETE_USER',
      targetType: 'User',
      targetId: req.params.id,
      details: { name: user.name, email: user.email },
      req,
    });

    res.status(200).json({
      success: true,
      message: 'تم حذف المستخدم وملفاته المرتبطة بنجاح',
    });
  } catch (error) {
    next(error);
  }
};

// @desc Suspend or Reactivate a user
// @route PUT /api/admin/users/:id/status
export const updateUserStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const previousStatus = user.status;
    user.status = status;
    await user.save();

    await logAudit({
      actorId: req.user._id,
      action: `USER_STATUS_CHANGE_${status.toUpperCase()}`,
      targetType: 'User',
      targetId: user._id,
      details: { previousStatus, newStatus: status },
      req,
    });

    res.status(200).json({
      success: true,
      message: `تم تحديث حالة المستخدم إلى (${status}) بنجاح`,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get all bookings for admin with filters
// @route GET /api/admin/bookings
export const getAllBookings = async (req, res, next) => {
  try {
    const { status, teacherId, studentId } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (teacherId) filter.teacherId = teacherId;
    if (studentId) filter.studentId = studentId;

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 200 });

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('studentId', 'name email phone avatar')
        .populate('teacherId', 'name email phone avatar')
        .populate('courseId', 'name')
        .populate('stageId', 'name')
        .sort({ lessonDate: -1, startTime: -1 })
        .skip(skip)
        .limit(limit),
      Booking.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      count: bookings.length,
      total,
      page,
      limit,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin Update Booking (Status, Notes, etc. - Full Edit CRUD)
// @route PUT /api/admin/bookings/:id
export const updateBooking = async (req, res, next) => {
  try {
    const { status, studentNotes, teacherNotes, startTime, endTime } = req.body;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (status) booking.status = status;
    if (studentNotes !== undefined) booking.studentNotes = studentNotes;
    if (teacherNotes !== undefined) booking.teacherNotes = teacherNotes;
    if (startTime) booking.startTime = startTime;
    if (endTime) booking.endTime = endTime;

    await booking.save();

    res.status(200).json({
      success: true,
      message: 'تم تحديث بيانات الحجز بنجاح',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin Delete / Cancel Booking
// @route DELETE /api/admin/bookings/:id
export const deleteBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findByIdAndDelete(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    await LiveSession.findOneAndDelete({ bookingId: req.params.id });

    res.status(200).json({
      success: true,
      message: 'تم حذف الحجز بنجاح',
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get audit logs
// @route GET /api/admin/audit-logs
export const getAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.find()
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      count: logs.length,
      data: logs,
    });
  } catch (error) {
    next(error);
  }
};
