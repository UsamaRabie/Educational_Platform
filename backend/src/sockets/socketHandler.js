import mongoose from 'mongoose';
import { LiveSession } from '../models/LiveSession.js';
import { Booking } from '../models/Booking.js';
import { completeLesson } from '../services/lessonCompletion.js';
import { resolveUserFromToken } from '../middleware/auth.js';

const ACCESS_COOKIE = 'alm_access';

// The access token can arrive three ways: the socket auth payload (scripts and
// API clients), an Authorization header, or the httpOnly cookie the browser
// already holds. Browsers send the cookie with the handshake, so the SPA never
// has to touch the token itself.
const accessTokenFromCookieHeader = (cookieHeader) => {
  if (typeof cookieHeader !== 'string' || !cookieHeader) return null;
  const match = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ACCESS_COOKIE}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(ACCESS_COOKIE.length + 1));
};

const tokenFromHandshake = (socket) => {
  const authToken = socket.handshake.auth && socket.handshake.auth.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const header = socket.handshake.headers && socket.handshake.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.split(' ')[1];
  }
  return accessTokenFromCookieHeader(socket.handshake.headers && socket.handshake.headers.cookie);
};

export const setupSocketHandlers = (io) => {
  // Map of active sockets in rooms: roomId -> Set of socketIds
  const roomUsers = new Map();

  // Every socket connection must present a valid access token. Identity always
  // comes from the token, never from values the client sends in an event.
  io.use(async (socket, next) => {
    try {
      const token = tokenFromHandshake(socket);
      if (!token) return next(new Error('unauthorized'));

      // Same checks as the HTTP API: valid token, live session, active account.
      const user = await resolveUserFromToken(token);
      if (!user) return next(new Error('unauthorized'));
      if (user.status === 'suspended') return next(new Error('forbidden'));

      socket.user = user;
      return next();
    } catch (error) {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const selfId = String(socket.user._id);
    const publicUser = () => ({ _id: selfId, name: socket.user.name, role: socket.user.role, avatar: socket.user.avatar });

    // 1. Personal room for instant notifications: always the caller's own room.
    socket.join(`user_${selfId}`);
    socket.on('join_user_channel', () => {
      socket.join(`user_${selfId}`);
    });

    // Returns the booking when the connected user is a party to it (or an admin).
    const authorizeBooking = async (bookingId) => {
      if (!bookingId || !mongoose.isValidObjectId(bookingId)) return null;
      const booking = await Booking.findById(bookingId).select('studentId teacherId');
      if (!booking) return null;
      const isParty = String(booking.studentId) === selfId || String(booking.teacherId) === selfId;
      if (!isParty && socket.user.role !== 'admin') return null;
      return booking;
    };

    // Returns the live session when the connected user may enter that room.
    const authorizeRoom = async (roomId) => {
      if (!roomId || typeof roomId !== 'string') return null;
      const session = await LiveSession.findOne({ roomId }).select('teacherId studentId status bookingId');
      if (!session) return null;
      const isParty = String(session.teacherId) === selfId || String(session.studentId) === selfId;
      if (!isParty && socket.user.role !== 'admin') return null;
      return session;
    };

    // Room-scoped events are only relayed for the room this socket actually joined.
    const isInRoom = (roomId) => Boolean(socket.data && socket.data.roomId && socket.data.roomId === roomId);

    // 1.1 Direct Chat Channel for Student & Teacher before/after lessons
    socket.on('join_chat_channel', async (bookingId) => {
      const booking = await authorizeBooking(bookingId);
      if (!booking) return;
      socket.join(`booking_${bookingId}`);
    });

    socket.on('leave_chat_channel', (bookingId) => {
      if (bookingId) {
        socket.leave(`booking_${bookingId}`);
      }
    });

    // 2. WebRTC Live Lesson Room
    socket.on('join_lesson_room', async ({ roomId } = {}) => {
      const session = await authorizeRoom(roomId);
      if (!session) {
        socket.emit('room_error', {
          message: 'غير مصرح لك بالانضمام إلى هذه الغرفة / Not authorized to join this room',
        });
        return;
      }

      socket.join(`room_${roomId}`);
      socket.data = { roomId };

      if (!roomUsers.has(roomId)) {
        roomUsers.set(roomId, new Set());
      }
      const usersInRoom = roomUsers.get(roomId);
      usersInRoom.add(socket.id);

      // Notify existing peers that a new user joined
      socket.to(`room_${roomId}`).emit('peer_joined', {
        socketId: socket.id,
        user: publicUser(),
      });

      // Send to the newcomer the count of other participants
      socket.emit('room_ready', {
        otherParticipantsCount: usersInRoom.size - 1,
      });
    });

    // Notify room when a peer is fully ready to receive offers
    socket.on('peer_ready_for_offer', ({ roomId } = {}) => {
      if (!isInRoom(roomId)) return;
      socket.to(`room_${roomId}`).emit('peer_ready_for_offer', {
        senderSocketId: socket.id,
      });
    });

    // Explicit leave
    socket.on('leave_lesson_room', ({ roomId } = {}) => {
      if (!isInRoom(roomId)) return;

      if (roomUsers.has(roomId)) {
        roomUsers.get(roomId).delete(socket.id);
        if (roomUsers.get(roomId).size === 0) {
          roomUsers.delete(roomId);
        }
      }
      socket.leave(`room_${roomId}`);
      socket.to(`room_${roomId}`).emit('peer_disconnected', {
        socketId: socket.id,
        user: publicUser(),
      });
      socket.data = {};
    });

    // WebRTC Offer
    socket.on('send_offer', ({ roomId, sdp } = {}) => {
      if (!isInRoom(roomId)) return;
      socket.to(`room_${roomId}`).emit('receive_offer', {
        sdp,
        senderSocketId: socket.id,
      });
    });

    // WebRTC Answer
    socket.on('send_answer', ({ roomId, sdp } = {}) => {
      if (!isInRoom(roomId)) return;
      socket.to(`room_${roomId}`).emit('receive_answer', {
        sdp,
        senderSocketId: socket.id,
      });
    });

    // ICE Candidate exchange
    socket.on('send_ice_candidate', ({ roomId, candidate } = {}) => {
      if (!isInRoom(roomId)) return;
      socket.to(`room_${roomId}`).emit('receive_ice_candidate', {
        candidate,
        senderSocketId: socket.id,
      });
    });

    // Media state toggles (camera on/off, mic on/off, screen sharing)
    socket.on('toggle_media', ({ roomId, type, enabled } = {}) => {
      if (!isInRoom(roomId)) return;
      socket.to(`room_${roomId}`).emit('peer_media_toggle', {
        type, // 'audio' | 'video' | 'screen'
        enabled,
        socketId: socket.id,
      });
    });

    // In-room chat
    socket.on('send_room_chat', async ({ roomId, message } = {}) => {
      if (!isInRoom(roomId)) return;
      if (typeof message !== 'string' || !message.trim()) return;

      const payload = {
        senderId: selfId,
        senderName: socket.user.name,
        message: message.trim(),
        sentAt: new Date().toISOString(),
      };

      io.to(`room_${roomId}`).emit('receive_room_chat', payload);

      // Persist in LiveSession chat messages
      try {
        await LiveSession.findOneAndUpdate(
          { roomId },
          {
            $push: {
              chatMessages: {
                senderId: selfId,
                senderName: socket.user.name,
                message: payload.message,
                sentAt: new Date(),
              },
            },
          }
        );
      } catch (err) {
        console.error('Failed to save in-session chat message:', err.message);
      }
    });

    // Real-time whiteboard synchronization
    socket.on('whiteboard_stroke', ({ roomId, strokeData } = {}) => {
      if (!isInRoom(roomId)) return;
      socket.to(`room_${roomId}`).emit('receive_whiteboard_stroke', strokeData);
    });

    socket.on('whiteboard_clear', ({ roomId } = {}) => {
      if (!isInRoom(roomId)) return;
      socket.to(`room_${roomId}`).emit('receive_whiteboard_clear');
    });

    // End call signal: only the teacher of the session (or an admin) may end the
    // lesson and release the payout to the wallet.
    socket.on('end_lesson_call', async ({ roomId } = {}) => {
      if (!isInRoom(roomId)) return;

      const session = await authorizeRoom(roomId);
      if (!session) return;

      const isSessionTeacher = String(session.teacherId) === selfId;
      if (!isSessionTeacher && socket.user.role !== 'admin') {
        socket.emit('room_error', {
          message: 'إنهاء الحصة متاح للمعلم فقط / Only the teacher can end the lesson',
        });
        return;
      }

      io.to(`room_${roomId}`).emit('lesson_ended_by_peer');

      try {
        await LiveSession.findOneAndUpdate(
          { roomId, status: { $ne: 'completed' } },
          { $set: { status: 'completed', actualEndTime: new Date() } }
        );
        await completeLesson(session.bookingId);
      } catch (err) {
        console.error('Error ending lesson in socket handler:', err.message);
      }
    });

    // Disconnect cleanup
    socket.on('disconnect', () => {
      if (socket.data && socket.data.roomId) {
        const { roomId } = socket.data;
        if (roomUsers.has(roomId)) {
          roomUsers.get(roomId).delete(socket.id);
          if (roomUsers.get(roomId).size === 0) {
            roomUsers.delete(roomId);
          }
        }
        socket.to(`room_${roomId}`).emit('peer_disconnected', {
          socketId: socket.id,
          user: publicUser(),
        });
      }
    });
  });
};
