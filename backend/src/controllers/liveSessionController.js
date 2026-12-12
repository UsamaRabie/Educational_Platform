import { LiveSession } from '../models/LiveSession.js';
import { Booking } from '../models/Booking.js';
import { completeLesson, COMPLETABLE_BOOKING_STATUSES } from '../services/lessonCompletion.js';

// A live session may only be entered or changed by its teacher, its student, or an admin.
const sessionRole = (session, user) => {
  const userId = String(user._id);
  if (String(session.teacherId) === userId) return 'teacher';
  if (String(session.studentId) === userId) return 'student';
  if (user.role === 'admin') return 'admin';
  return null;
};

// @desc Get or Authorize Live Session for a Room
// @route GET /api/live/room/:roomId
export const getSessionByRoomId = async (req, res, next) => {
  try {
    const { roomId } = req.params;

    const session = await LiveSession.findOne({ roomId })
      .populate('bookingId')
      .populate('teacherId', 'name avatar role')
      .populate('studentId', 'name avatar role');

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'غرفة الدرس غير موجودة / Live session room not found',
      });
    }

    if (session.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'تم إنهاء هذه الحصة الدراسية واعتمادها مسبقاً ولا يمكن دخولها مرة أخرى.',
        isCompleted: true,
      });
    }

    // Security check: only teacher, student, or admin
    const userId = String(req.user._id);
    const isTeacher = String(session.teacherId._id) === userId;
    const isStudent = String(session.studentId._id) === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isTeacher && !isStudent && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بالانضمام إلى هذا الدرس المباشر / Not authorized to join this private session',
      });
    }

    res.status(200).json({
      success: true,
      data: session,
      roleInRoom: isAdmin ? 'admin' : isTeacher ? 'teacher' : 'student',
    });
  } catch (error) {
    next(error);
  }
};

// @desc Join live session room
// @route POST /api/live/room/:roomId/join
export const joinSession = async (req, res, next) => {
  try {
    const { roomId } = req.params;
    const userId = String(req.user._id);

    const session = await LiveSession.findOne({ roomId });
    if (!session) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    const role = sessionRole(session, req.user);
    if (!role) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بالانضمام إلى هذا الدرس المباشر / Not authorized to join this private session',
      });
    }

    const isTeacher = role === 'teacher';
    const isStudent = role === 'student';

    if (isTeacher) {
      session.isTeacherConnected = true;
      if (!session.teacherJoinedAt) session.teacherJoinedAt = new Date();
    } else if (isStudent) {
      session.isStudentConnected = true;
      if (!session.studentJoinedAt) session.studentJoinedAt = new Date();
    }

    // If both participants are in, update status to 'in_progress'
    if (session.isTeacherConnected && session.isStudentConnected) {
      session.status = 'in_progress';
      if (!session.actualStartTime) session.actualStartTime = new Date();

      // Update Booking status as well
      await Booking.findByIdAndUpdate(session.bookingId, { status: 'in_progress' });
    }

    await session.save();

    res.status(200).json({
      success: true,
      message: 'Joined session successfully',
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Leave or End live session
// @route POST /api/live/room/:roomId/leave
export const leaveSession = async (req, res, next) => {
  try {
    const { roomId } = req.params;
    const { endLesson } = req.body || {};

    const session = await LiveSession.findOne({ roomId });
    if (!session) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    const role = sessionRole(session, req.user);
    if (!role) {
      return res.status(403).json({
        success: false,
        message: 'غير مصرح لك بتعديل هذا الدرس المباشر / Not authorized to update this private session',
      });
    }

    const isTeacher = role === 'teacher';
    const isStudent = role === 'student';

    if (isTeacher) {
      session.isTeacherConnected = false;
      session.teacherLeftAt = new Date();
    } else if (isStudent) {
      session.isStudentConnected = false;
      session.studentLeftAt = new Date();
    }

    const shouldComplete = endLesson === true || endLesson === 'true';

    if (shouldComplete) {
      // Ending the lesson is the teacher's (or an admin's) call: it releases the
      // teacher payout and closes the room for both sides.
      if (!isTeacher && role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'إنهاء الحصة متاح للمعلم فقط / Only the teacher can end the lesson',
        });
      }

      session.status = 'completed';
      session.actualEndTime = new Date();

      if (session.actualStartTime) {
        session.durationSeconds = Math.round((session.actualEndTime - session.actualStartTime) / 1000);
      }

      await session.save();

      // Marks the booking completed and credits the wallet (single transition,
      // idempotent per booking).
      await completeLesson(session.bookingId);

      return res.status(200).json({
        success: true,
        message: 'Session updated successfully',
        data: session,
      });
    }

    await session.save();

    res.status(200).json({
      success: true,
      message: 'Session updated successfully',
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin monitor active live sessions
// @route GET /api/live/active
export const getActiveLiveSessions = async (req, res, next) => {
  try {
    const activeSessions = await LiveSession.find({
      status: { $in: ['in_progress', 'scheduled'] },
    })
      .populate('teacherId', 'name avatar')
      .populate('studentId', 'name avatar')
      .populate({
        path: 'bookingId',
        populate: ['courseId', 'stageId'],
      })
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: activeSessions.length,
      data: activeSessions,
    });
  } catch (error) {
    next(error);
  }
};
