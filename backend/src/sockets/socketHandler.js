import { LiveSession } from '../models/LiveSession.js';
import { Booking } from '../models/Booking.js';
import { creditTeacherWallet } from '../services/walletService.js';

export const setupSocketHandlers = (io) => {
  // Map of active sockets in rooms: roomId -> Set of socketIds
  const roomUsers = new Map();

  io.on('connection', (socket) => {
    // 1. Join personal room for instant notifications
    socket.on('join_user_channel', (userId) => {
      if (userId) {
        socket.join(`user_${userId}`);
      }
    });

    // 1.1 Direct Chat Channel for Student & Teacher before/after lessons
    socket.on('join_chat_channel', (bookingId) => {
      if (bookingId) {
        socket.join(`booking_${bookingId}`);
      }
    });

    socket.on('leave_chat_channel', (bookingId) => {
      if (bookingId) {
        socket.leave(`booking_${bookingId}`);
      }
    });

    // 2. WebRTC Live Lesson Room
    socket.on('join_lesson_room', async ({ roomId, user }) => {
      socket.join(`room_${roomId}`);
      socket.data = { roomId, user };

      if (!roomUsers.has(roomId)) {
        roomUsers.set(roomId, new Set());
      }
      const usersInRoom = roomUsers.get(roomId);
      usersInRoom.add(socket.id);

      // Notify existing peers that a new user joined
      socket.to(`room_${roomId}`).emit('peer_joined', {
        socketId: socket.id,
        user,
      });

      // Send to the newcomer the count of other participants
      socket.emit('room_ready', {
        otherParticipantsCount: usersInRoom.size - 1,
      });
    });

    // Notify room when a peer is fully ready to receive offers
    socket.on('peer_ready_for_offer', ({ roomId }) => {
      socket.to(`room_${roomId}`).emit('peer_ready_for_offer', {
        senderSocketId: socket.id,
      });
    });

    // Explicit leave
    socket.on('leave_lesson_room', ({ roomId }) => {
      if (socket.data && socket.data.roomId === roomId) {
        if (roomUsers.has(roomId)) {
          roomUsers.get(roomId).delete(socket.id);
          if (roomUsers.get(roomId).size === 0) {
            roomUsers.delete(roomId);
          }
        }
        socket.leave(`room_${roomId}`);
        socket.to(`room_${roomId}`).emit('peer_disconnected', {
          socketId: socket.id,
          user: socket.data.user,
        });
      }
    });

    // WebRTC Offer
    socket.on('send_offer', ({ roomId, sdp }) => {
      socket.to(`room_${roomId}`).emit('receive_offer', {
        sdp,
        senderSocketId: socket.id,
      });
    });

    // WebRTC Answer
    socket.on('send_answer', ({ roomId, sdp }) => {
      socket.to(`room_${roomId}`).emit('receive_answer', {
        sdp,
        senderSocketId: socket.id,
      });
    });

    // ICE Candidate exchange
    socket.on('send_ice_candidate', ({ roomId, candidate }) => {
      socket.to(`room_${roomId}`).emit('receive_ice_candidate', {
        candidate,
        senderSocketId: socket.id,
      });
    });

    // Media state toggles (camera on/off, mic on/off, screen sharing)
    socket.on('toggle_media', ({ roomId, type, enabled }) => {
      socket.to(`room_${roomId}`).emit('peer_media_toggle', {
        type, // 'audio' | 'video' | 'screen'
        enabled,
        socketId: socket.id,
      });
    });

    // In-room chat
    socket.on('send_room_chat', async ({ roomId, message, user }) => {
      const payload = {
        senderId: user._id,
        senderName: user.name,
        message,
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
                senderId: user._id,
                senderName: user.name,
                message,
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
    socket.on('whiteboard_stroke', ({ roomId, strokeData }) => {
      socket.to(`room_${roomId}`).emit('receive_whiteboard_stroke', strokeData);
    });

    socket.on('whiteboard_clear', ({ roomId }) => {
      socket.to(`room_${roomId}`).emit('receive_whiteboard_clear');
    });

    // End call signal
    socket.on('end_lesson_call', async ({ roomId }) => {
      io.to(`room_${roomId}`).emit('lesson_ended_by_peer');

      try {
        const session = await LiveSession.findOne({ roomId });
        if (session && session.status !== 'completed') {
          session.status = 'completed';
          session.actualEndTime = new Date();
          if (session.actualStartTime) {
            session.durationSeconds = Math.round((session.actualEndTime - session.actualStartTime) / 1000);
          }
          await session.save();

          await Booking.findByIdAndUpdate(session.bookingId, { status: 'completed' });
          await creditTeacherWallet(session.bookingId);
        }
      } catch (err) {
        console.error('Error ending lesson in socket handler:', err.message);
      }
    });

    // Disconnect cleanup
    socket.on('disconnect', () => {
      if (socket.data && socket.data.roomId) {
        const { roomId, user } = socket.data;
        if (roomUsers.has(roomId)) {
          roomUsers.get(roomId).delete(socket.id);
          if (roomUsers.get(roomId).size === 0) {
            roomUsers.delete(roomId);
          }
        }
        socket.to(`room_${roomId}`).emit('peer_disconnected', {
          socketId: socket.id,
          user,
        });
      }
    });
  });
};
