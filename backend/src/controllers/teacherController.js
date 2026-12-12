import { User } from '../models/User.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { TeacherApplication } from '../models/TeacherApplication.js';
import { Availability } from '../models/Availability.js';
import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { TeacherWallet } from '../models/TeacherWallet.js';
import { Course } from '../models/Course.js';
import { isValidObjectId, isTimeString, timeToMinutes } from '../middleware/validate.js';
import { attachBadges, attachBadgeToProfile } from '../services/badgeService.js';
import { compareByBadge, BADGE_RULES } from '../config/badges.js';

// Fields that are only for the teacher themselves and the admin panel:
// date of birth and the uploaded degree / certificate documents.
const PRIVATE_PROFILE_FIELDS = ['dateOfBirth', 'universityDegreeFile', 'coursesCertificatesFile', 'quadrupleName'];

const MAX_SLOTS_PER_DAY = 24;
const MAX_BLOCKED_DATES = 366;

const ensureScheduleRows = async (teacherId) => {
  const existing = await Availability.find({ teacherId }).select('dayOfWeek').lean();
  const have = new Set(existing.map((row) => row.dayOfWeek));

  for (let day = 0; day <= 6; day += 1) {
    if (have.has(day)) continue;
    try {
      // Idempotent: a unique index on (teacherId, dayOfWeek) plus $setOnInsert
      // means concurrent requests can never create duplicate rows.
      await Availability.updateOne(
        { teacherId, dayOfWeek: day },
        { $setOnInsert: { teacherId, dayOfWeek: day, slots: [], blockedDates: [] } },
        { upsert: true }
      );
    } catch (error) {
      if (!error || error.code !== 11000) throw error;
    }
  }
};

// @desc Browse approved teachers with filters (STRICT: only approved and active teachers)
// @route GET /api/teachers
export const getTeachers = async (req, res, next) => {
  try {
    const { stageId, courseId, search } = req.query;

    const profileFilter = { isApproved: true };
    if (stageId) profileFilter.stages = stageId;
    if (courseId) profileFilter.courses = courseId;

    const teacherProfiles = await TeacherProfile.find(profileFilter)
      .populate({
        path: 'userId',
        select: 'name avatar status bio',
        match: { status: 'active' },
      })
      .populate('stages')
      .populate('courses');

    // Filter out profiles whose user account isn't active
    const activeProfiles = teacherProfiles.filter((tp) => tp.userId !== null);

    let results = activeProfiles;
    if (search) {
      const q = search.toLowerCase();
      results = results.filter(
        (tp) =>
          tp.userId.name.toLowerCase().includes(q) ||
          tp.quadrupleName?.toLowerCase().includes(q) ||
          tp.headline?.toLowerCase().includes(q) ||
          tp.bio?.toLowerCase().includes(q) ||
          tp.specializations?.some((s) => s.toLowerCase().includes(q)) ||
          tp.skills?.some((s) => s.toLowerCase().includes(q))
      );
    }

    // Badges are computed from real activity, and the listing is ordered by them:
    // badge tier first, then rating, then completed lessons.
    const withBadges = await attachBadges(results);
    withBadges.sort(compareByBadge);

    res.status(200).json({
      success: true,
      count: withBadges.length,
      data: withBadges,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Badge ladder (thresholds), so the client can explain a badge
// @route GET /api/teachers/badges
export const getBadgeRules = async (req, res) => {
  res.status(200).json({
    success: true,
    data: BADGE_RULES.map((rule) => ({
      key: rule.key,
      tier: rule.tier,
      label: rule.label,
      description: rule.description,
      color: rule.color,
      rule: {
        minCompletedLessons: rule.minCompletedLessons,
        minReviews: rule.minReviews,
        minRating: rule.minRating,
      },
    })),
  });
};

// @desc Get single teacher by user id or profile id
// @route GET /api/teachers/:id
export const getTeacherById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'معرّف المعلم غير صالح / Invalid teacher id' });
    }

    const profile = await TeacherProfile.findOne({
      $or: [{ _id: id }, { userId: id }],
    })
      .populate('userId', 'name avatar bio status')
      .populate('stages')
      .populate('grades')
      .populate('courses');

    if (!profile) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found' });
    }

    // Availability
    const availability = await Availability.find({ teacherId: profile.userId._id }).sort({ dayOfWeek: 1 });

    // Fetch recent reviews
    const reviews = await Review.find({ teacherId: profile.userId._id })
      .populate('studentId', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(10);

    const profileData = profile.toObject();

    // Only the teacher themselves or an admin may see the personal fields.
    const isOwner =
      req.user &&
      (String(profileData.userId?._id) === String(req.user._id) || req.user.role === 'admin');

    if (!isOwner) {
      PRIVATE_PROFILE_FIELDS.forEach((field) => {
        delete profileData[field];
      });
    }

    // The badge travels with the profile so a teacher card and a teacher page
    // always agree.
    const profileWithBadge = await attachBadgeToProfile(profileData);

    res.status(200).json({
      success: true,
      data: {
        profile: profileWithBadge,
        availability,
        reviews,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc Update teacher profile (logged-in teacher)
// @route PUT /api/teachers/profile
export const updateTeacherProfile = async (req, res, next) => {
  try {
    const {
      quadrupleName,
      dateOfBirth,
      graduationYear,
      universityDegreeFile,
      coursesCertificatesFile,
      skills,
      stages,
      courses,
      headline,
      bio,
      qualifications,
      experienceYears,
      specializations,
    } = req.body;

    let profile = await TeacherProfile.findOne({ userId: req.user._id });
    if (!profile) {
      profile = new TeacherProfile({ userId: req.user._id });
    }

    if (quadrupleName !== undefined) profile.quadrupleName = quadrupleName;
    if (dateOfBirth !== undefined) profile.dateOfBirth = dateOfBirth;
    if (graduationYear !== undefined) profile.graduationYear = graduationYear;
    if (universityDegreeFile !== undefined) {
      if (typeof universityDegreeFile === 'string') {
        profile.universityDegreeFile = { title: 'وثيقة شهادة الجامعة', url: universityDegreeFile };
      } else {
        profile.universityDegreeFile = universityDegreeFile;
      }
    }
    if (coursesCertificatesFile !== undefined) {
      if (typeof coursesCertificatesFile === 'string') {
        profile.coursesCertificatesFile = { title: 'شهادات الدورات والكورسات', url: coursesCertificatesFile };
      } else {
        profile.coursesCertificatesFile = coursesCertificatesFile;
      }
    }

    if (skills !== undefined) {
      profile.skills = Array.isArray(skills)
        ? skills
        : typeof skills === 'string'
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    }

    if (courses !== undefined) {
      profile.courses = courses;
      if (Array.isArray(courses) && courses.length > 0) {
        const attachedCourses = await Course.find({ _id: { $in: courses } });
        const derivedStageIds = attachedCourses
          .map((c) => c.stageId?.toString())
          .filter(Boolean);
        const explicitStages = (stages || profile.stages || []).map((s) => s.toString());
        const mergedStages = Array.from(new Set([...explicitStages, ...derivedStageIds]));
        profile.stages = mergedStages;
      } else if (stages !== undefined) {
        profile.stages = stages;
      }
    } else if (stages !== undefined) {
      profile.stages = stages;
    }

    if (headline !== undefined) profile.headline = headline;
    if (bio !== undefined) profile.bio = bio;
    if (qualifications !== undefined) profile.qualifications = qualifications;
    if (experienceYears !== undefined) profile.experienceYears = experienceYears;
    if (specializations !== undefined) profile.specializations = specializations;

    // Determine completeness:
    // Requires: quadrupleName, dateOfBirth, graduationYear, universityDegreeFile, skills, stages, courses
    const hasDegree = Boolean(profile.universityDegreeFile?.url);
    const isComplete = Boolean(
      profile.quadrupleName &&
      profile.dateOfBirth &&
      profile.graduationYear &&
      hasDegree &&
      profile.skills?.length > 0 &&
      profile.stages?.length > 0 &&
      profile.courses?.length > 0
    );

    profile.isProfileComplete = isComplete;
    await profile.save();

    // If quadruple name changed, sync user name
    if (quadrupleName) {
      await User.findByIdAndUpdate(req.user._id, { name: quadrupleName });
    }

    // Sync or create TeacherApplication for Admin Review
    await TeacherApplication.findOneAndUpdate(
      { userId: req.user._id },
      {
        userId: req.user._id,
        quadrupleName: profile.quadrupleName,
        dateOfBirth: profile.dateOfBirth,
        graduationYear: profile.graduationYear,
        universityDegreeFile: profile.universityDegreeFile,
        coursesCertificatesFile: profile.coursesCertificatesFile,
        skills: profile.skills,
        stages: profile.stages,
        courses: profile.courses,
        bio: profile.bio,
        isProfileComplete: isComplete,
        status: profile.isApproved ? 'approved' : 'pending',
      },
      { upsert: true, new: true }
    );

    const populatedProfile = await TeacherProfile.findById(profile._id)
      .populate('stages')
      .populate('courses');

    res.status(200).json({
      success: true,
      message: isComplete
        ? 'تم حفظ البيانات بنجاح ورفع الملف للإدارة للاعتماد!'
        : 'تم حفظ التعديلات بنجاح. يرجى استكمال باقي المتطلبات.',
      data: populatedProfile,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin Edit Teacher Profile (Full CRUD)
// @route PUT /api/teachers/:teacherId/admin-update
export const adminUpdateTeacherProfile = async (req, res, next) => {
  try {
    const { teacherId } = req.params;
    const {
      name,
      quadrupleName,
      email,
      phone,
      headline,
      bio,
      graduationYear,
      dateOfBirth,
      skills,
      stages,
      courses,
      isApproved,
      status,
      experienceYears,
    } = req.body;

    // Update User
    const userUpdates = {};
    if (name) userUpdates.name = name;
    if (quadrupleName) userUpdates.name = quadrupleName;
    if (email) userUpdates.email = email.toLowerCase();
    if (phone) userUpdates.phone = phone;
    if (status) userUpdates.status = status;
    if (bio !== undefined) userUpdates.bio = bio;

    if (Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(teacherId, userUpdates);
    }

    // Update Profile
    let profile = await TeacherProfile.findOne({ userId: teacherId });
    if (!profile) {
      profile = new TeacherProfile({ userId: teacherId });
    }

    if (quadrupleName !== undefined) profile.quadrupleName = quadrupleName;
    if (dateOfBirth !== undefined) profile.dateOfBirth = dateOfBirth;
    if (graduationYear !== undefined) profile.graduationYear = graduationYear;
    if (headline !== undefined) profile.headline = headline;
    if (bio !== undefined) profile.bio = bio;
    if (skills !== undefined) profile.skills = skills;
    if (courses !== undefined) {
      profile.courses = courses;
      // Automatically derive and ensure stages array contains all stages of the selected courses
      if (Array.isArray(courses) && courses.length > 0) {
        const attachedCourses = await Course.find({ _id: { $in: courses } });
        const derivedStageIds = attachedCourses
          .map((c) => c.stageId?.toString())
          .filter(Boolean);
        const explicitStages = (stages || profile.stages || []).map((s) => s.toString());
        const mergedStages = Array.from(new Set([...explicitStages, ...derivedStageIds]));
        profile.stages = mergedStages;
      } else if (stages !== undefined) {
        profile.stages = stages;
      }
    } else if (stages !== undefined) {
      profile.stages = stages;
    }
    if (isApproved !== undefined) profile.isApproved = isApproved;
    if (experienceYears !== undefined) profile.experienceYears = experienceYears;

    profile.isProfileComplete = Boolean(
      profile.quadrupleName &&
      profile.dateOfBirth &&
      profile.graduationYear &&
      profile.stages?.length > 0 &&
      profile.courses?.length > 0
    );

    await profile.save();

    // Also update Application if exists
    await TeacherApplication.findOneAndUpdate(
      { userId: teacherId },
      {
        status: profile.isApproved ? 'approved' : 'pending',
        isProfileComplete: profile.isProfileComplete,
        quadrupleName: profile.quadrupleName,
        stages: profile.stages,
        courses: profile.courses,
      }
    );

    const updated = await TeacherProfile.findById(profile._id)
      .populate('userId')
      .populate('stages')
      .populate('courses');

    res.status(200).json({
      success: true,
      message: 'تم تحديث بيانات المعلم من قبل الإدارة بنجاح',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get teacher availability schedule
// @route GET /api/teachers/availability or /api/teachers/:teacherId/availability
export const getTeacherAvailability = async (req, res, next) => {
  try {
    const teacherId = req.params.teacherId || req.user._id;

    if (!isValidObjectId(teacherId)) {
      return res.status(400).json({ success: false, message: 'معرّف المعلم غير صالح / Invalid teacher id' });
    }

    await ensureScheduleRows(teacherId);
    const availability = await Availability.find({ teacherId }).sort({ dayOfWeek: 1 });

    res.status(200).json({ success: true, data: availability });
  } catch (error) {
    next(error);
  }
};

// @desc Set teacher availability schedule (Supports full schedule array, single day update, and blocked dates)
// @route POST /api/teachers/availability
export const setTeacherAvailability = async (req, res, next) => {
  try {
    const teacherId = req.user._id;
    const { schedules, blockedDates, dayOfWeek, slots } = req.body || {};

    const invalid = (message) => res.status(400).json({ success: false, message });

    const parseDay = (value) => {
      const day = Number(value);
      return Number.isInteger(day) && day >= 0 && day <= 6 ? day : null;
    };

    // Slots are validated before anything is written: a published schedule is
    // what students book against, so it must be a real, ordered HH:MM window.
    const cleanSlots = (input) => {
      if (input === undefined) return { ok: true, slots: undefined };
      if (!Array.isArray(input)) return { ok: false, message: 'قائمة الأوقات غير صالحة / slots must be an array' };
      if (input.length > MAX_SLOTS_PER_DAY) {
        return { ok: false, message: `الحد الأقصى ${MAX_SLOTS_PER_DAY} موعداً في اليوم / Too many slots for one day` };
      }

      const cleaned = [];
      for (const slot of input) {
        if (!slot || typeof slot !== 'object') {
          return { ok: false, message: 'موعد غير صالح / Invalid slot' };
        }
        if (!isTimeString(slot.startTime) || !isTimeString(slot.endTime)) {
          return { ok: false, message: 'صيغة الوقت غير صالحة، استخدم HH:MM / Invalid time format, expected HH:MM' };
        }
        if (timeToMinutes(slot.endTime) <= timeToMinutes(slot.startTime)) {
          return { ok: false, message: 'وقت النهاية يجب أن يكون بعد وقت البداية / End time must be after start time' };
        }
        cleaned.push({
          startTime: slot.startTime,
          endTime: slot.endTime,
          isAvailable: slot.isAvailable !== false,
        });
      }
      return { ok: true, slots: cleaned };
    };

    // 1. If blockedDates is provided, sanitize and update across all teacher records
    if (blockedDates !== undefined) {
      if (!Array.isArray(blockedDates) || blockedDates.length > MAX_BLOCKED_DATES) {
        return invalid(`قائمة أيام الإجازة غير صالحة / Invalid blocked dates list (max ${MAX_BLOCKED_DATES})`);
      }

      const sanitizedBlockedDates = blockedDates.map((value) => new Date(value));
      if (sanitizedBlockedDates.some((date) => Number.isNaN(date.getTime()))) {
        return invalid('تاريخ الإجازة غير صالح / Invalid blocked date');
      }

      await Availability.updateMany({ teacherId }, { $set: { blockedDates: sanitizedBlockedDates } });
    }

    // 2. If single day is provided
    if (dayOfWeek !== undefined || slots !== undefined) {
      const day = parseDay(dayOfWeek);
      if (day === null) {
        return invalid('يوم الأسبوع غير صالح / dayOfWeek must be a whole number from 0 to 6');
      }

      const parsed = cleanSlots(slots);
      if (!parsed.ok) return invalid(parsed.message);

      await Availability.findOneAndUpdate(
        { teacherId, dayOfWeek: day },
        { teacherId, dayOfWeek: day, slots: parsed.slots || [] },
        { upsert: true, new: true, runValidators: true }
      );
    }

    // 3. If array of schedules is provided
    if (schedules !== undefined) {
      if (!Array.isArray(schedules)) {
        return invalid('جدول المواعيد غير صالح / schedules must be an array');
      }

      for (const item of schedules) {
        const day = parseDay(item?.dayOfWeek);
        if (day === null) {
          return invalid('يوم الأسبوع غير صالح / dayOfWeek must be a whole number from 0 to 6');
        }
        const parsed = cleanSlots(item.slots);
        if (!parsed.ok) return invalid(parsed.message);

        await Availability.findOneAndUpdate(
          { teacherId, dayOfWeek: day },
          { teacherId, dayOfWeek: day, slots: parsed.slots || [] },
          { upsert: true, new: true, runValidators: true }
        );
      }
    }

    // 4. Return complete updated 7-day schedule directly from DB
    const updated = await Availability.find({ teacherId }).sort({ dayOfWeek: 1 });
    res.status(200).json({
      success: true,
      message: 'تم حفظ وتحديث جدول الأوقات بنجاح في قاعدة البيانات',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Teacher Dashboard Stats
// @route GET /api/teachers/dashboard-stats
export const getTeacherDashboardStats = async (req, res, next) => {
  try {
    const teacherId = req.user._id;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const totalUpcoming = await Booking.countDocuments({
      teacherId,
      status: { $in: ['confirmed', 'pending'] },
      lessonDate: { $gte: startOfToday },
    });

    const totalCompleted = await Booking.countDocuments({
      teacherId,
      status: 'completed',
    });

    const totalCancelled = await Booking.countDocuments({
      teacherId,
      status: 'cancelled',
    });

    const totalStudentsTaught = await Booking.distinct('studentId', {
      teacherId,
      status: 'completed',
    });

    const wallet = (await TeacherWallet.findOne({ teacherId })) || {
      totalEarned: 0,
      availableBalance: 0,
      pendingBalance: 0,
    };

    const recentBookings = await Booking.find({ teacherId })
      .populate('studentId', 'name avatar email phone')
      .populate('courseId', 'name')
      .populate('stageId', 'name')
      .sort({ lessonDate: -1, startTime: -1 })
      .limit(5);

    const profile = await TeacherProfile.findOne({ userId: teacherId })
      .populate('stages')
      .populate('courses');

    res.status(200).json({
      success: true,
      data: {
        totalUpcoming,
        totalCompleted,
        totalCancelled,
        totalStudentsCount: totalStudentsTaught.length,
        wallet,
        recentBookings,
        profile,
      },
    });
  } catch (error) {
    next(error);
  }
};
