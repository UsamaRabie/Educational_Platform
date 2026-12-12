import { TeacherProfile } from '../models/TeacherProfile.js';

// Teacher-only actions that publish a schedule or receive bookings require an
// approved teacher profile, not just the teacher role.
export const requireApprovedTeacher = async (req, res, next) => {
  try {
    const profile = await TeacherProfile.findOne({ userId: req.user._id }).select('isApproved');
    if (!profile || !profile.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'حساب المعلم لم يُعتمد بعد، لا يمكن تنفيذ هذا الإجراء / Teacher account is not approved yet',
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};
