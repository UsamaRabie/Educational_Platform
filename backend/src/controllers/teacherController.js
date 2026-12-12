import { User } from '../models/User.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { TeacherApplication } from '../models/TeacherApplication.js';
import { Availability } from '../models/Availability.js';
import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { TeacherWallet } from '../models/TeacherWallet.js';
import { Course } from '../models/Course.js';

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
        select: 'name email phone avatar status bio',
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

    res.status(200).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get single teacher by user id or profile id
// @route GET /api/teachers/:id
export const getTeacherById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let profile = await TeacherProfile.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { userId: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }],
    })
      .populate('userId', 'name email phone avatar bio status')
      .populate('stages')
      .populate('grades')
      .populate('courses');

    if (!profile) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found' });
    }

    // Fetch availability
    const availability = await Availability.find({ teacherId: profile.userId._id }).sort({ dayOfWeek: 1 });

    // Fetch recent reviews
    const reviews = await Review.find({ teacherId: profile.userId._id })
      .populate('studentId', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      data: {
        profile,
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
    let availability = await Availability.find({ teacherId }).sort({ dayOfWeek: 1 });

    // Ensure all 7 days (0..6) exist in MongoDB for this teacher
    if (availability.length < 7) {
      const existingDays = new Set(availability.map((a) => a.dayOfWeek));
      const existingBlockedDates = availability[0]?.blockedDates || [];
      const toInsert = [];
      for (let day = 0; day <= 6; day++) {
        if (!existingDays.has(day)) {
          toInsert.push({
            teacherId,
            dayOfWeek: day,
            slots: [],
            blockedDates: existingBlockedDates,
          });
        }
      }
      if (toInsert.length > 0) {
        await Availability.insertMany(toInsert);
        availability = await Availability.find({ teacherId }).sort({ dayOfWeek: 1 });
      }
    }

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
    const { schedules, blockedDates, dayOfWeek, slots } = req.body;

    // 1. If blockedDates is provided, sanitize and update across all teacher records
    if (blockedDates !== undefined) {
      const sanitizedBlockedDates = (Array.isArray(blockedDates) ? blockedDates : [])
        .filter(Boolean)
        .map((d) => (d instanceof Date ? d : new Date(d)));

      await Availability.updateMany(
        { teacherId },
        { $set: { blockedDates: sanitizedBlockedDates } }
      );
    }

    // 2. If single day is provided
    if (dayOfWeek !== undefined && slots !== undefined) {
      const cleanSlots = (slots || [])
        .filter((s) => s && s.startTime && s.endTime)
        .map((s) => ({
          startTime: s.startTime.trim(),
          endTime: s.endTime.trim(),
          isAvailable: s.isAvailable !== false,
        }));

      await Availability.findOneAndUpdate(
        { teacherId, dayOfWeek: Number(dayOfWeek) },
        {
          teacherId,
          dayOfWeek: Number(dayOfWeek),
          slots: cleanSlots,
        },
        { upsert: true, new: true }
      );
    }

    // 3. If array of schedules is provided
    if (Array.isArray(schedules)) {
      for (const item of schedules) {
        const cleanSlots = (item.slots || [])
          .filter((s) => s && s.startTime && s.endTime)
          .map((s) => ({
            startTime: s.startTime.trim(),
            endTime: s.endTime.trim(),
            isAvailable: s.isAvailable !== false,
          }));

        await Availability.findOneAndUpdate(
          { teacherId, dayOfWeek: Number(item.dayOfWeek) },
          {
            teacherId,
            dayOfWeek: Number(item.dayOfWeek),
            slots: cleanSlots,
          },
          { upsert: true, new: true }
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
