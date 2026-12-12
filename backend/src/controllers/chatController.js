import { ChatMessage } from '../models/ChatMessage.js';
import { Booking } from '../models/Booking.js';
import { Notification } from '../models/Notification.js';

// @desc Get chat messages for a specific booking
// @route GET /api/chat/:bookingId
export const getChatMessages = async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const userId = req.user._id;

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'الحجز غير موجود / Booking not found' });
    }

    const isStudent = String(booking.studentId) === String(userId);
    const isTeacher = String(booking.teacherId) === String(userId);
    const isAdmin = req.user.role === 'admin';

    if (!isStudent && !isTeacher && !isAdmin) {
      return res.status(403).json({ success: false, message: 'غير مصرح لك بالاطلاع على هذه المحادثة' });
    }

    // Mark unread messages sent to this user as read
    await ChatMessage.updateMany(
      { bookingId, receiverId: userId, read: false },
      { $set: { read: true } }
    );

    const messages = await ChatMessage.find({ bookingId })
      .populate('senderId', 'name avatar role')
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Send a message in booking chat
// @route POST /api/chat/:bookingId
export const sendChatMessage = async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const { message } = req.body;
    const senderId = req.user._id;

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'لا يمكن إرسال رسالة فارغة' });
    }

    const booking = await Booking.findById(bookingId)
      .populate('studentId', 'name')
      .populate('teacherId', 'name');

    if (!booking) {
      return res.status(404).json({ success: false, message: 'الحجز غير موجود' });
    }

    const isStudent = String(booking.studentId?._id || booking.studentId) === String(senderId);
    const isTeacher = String(booking.teacherId?._id || booking.teacherId) === String(senderId);
    const isAdmin = req.user.role === 'admin';

    if (!isStudent && !isTeacher && !isAdmin) {
      return res.status(403).json({ success: false, message: 'غير مصرح لك بإرسال رسائل في هذا الحجز' });
    }

    const receiverId = isStudent
      ? (booking.teacherId?._id || booking.teacherId)
      : (booking.studentId?._id || booking.studentId);

    const chatMsg = await ChatMessage.create({
      bookingId,
      senderId,
      receiverId,
      message: message.trim(),
    });

    const populatedMsg = await ChatMessage.findById(chatMsg._id)
      .populate('senderId', 'name avatar role');

    // Emit live via Socket.IO to booking channel and user channels
    if (req.io) {
      req.io.to(`booking_${bookingId}`).emit('direct_chat_message', populatedMsg);
      req.io.to(`user_${receiverId}`).emit('direct_chat_message', populatedMsg);
      req.io.to(`user_${senderId}`).emit('direct_chat_message', populatedMsg);
    }

    res.status(201).json({
      success: true,
      data: populatedMsg,
    });
  } catch (error) {
    next(error);
  }
};
