import mongoose from 'mongoose';

const liveSessionSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
    },
    roomId: {
      type: String,
      required: true,
      unique: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'in_progress', 'completed', 'interrupted'],
      default: 'scheduled',
    },
    actualStartTime: Date,
    actualEndTime: Date,
    durationSeconds: {
      type: Number,
      default: 0,
    },
    teacherJoinedAt: Date,
    studentJoinedAt: Date,
    teacherLeftAt: Date,
    studentLeftAt: Date,
    isTeacherConnected: {
      type: Boolean,
      default: false,
    },
    isStudentConnected: {
      type: Boolean,
      default: false,
    },
    chatMessages: [
      {
        senderId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        senderName: String,
        message: String,
        sentAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const LiveSession = mongoose.model('LiveSession', liveSessionSchema);
