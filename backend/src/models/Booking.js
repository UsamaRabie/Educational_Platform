import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      unique: true,
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    stageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EducationalStage',
      required: true,
    },
    gradeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Grade',
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    pricingRuleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PricingRule',
    },
    lessonDate: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String, // e.g. "14:00"
      required: true,
    },
    endTime: {
      type: String, // e.g. "15:00"
      required: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      default: 60,
    },
    // Immutable snapshot of financial figures at time of booking
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    platformCommissionRate: {
      type: Number,
      required: true,
      default: 20, // percentage e.g. 20%
    },
    platformCommissionAmount: {
      type: Number,
      required: true,
    },
    teacherEarning: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'SAR',
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'],
      default: 'confirmed',
    },
    meetingRoomId: {
      type: String,
      required: true,
    },
    studentNotes: {
      type: String,
      default: '',
    },
    teacherNotes: {
      type: String,
      default: '',
    },
    cancellationReason: {
      type: String,
      default: '',
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    cancelledAt: Date,
    isPaid: {
      type: Boolean,
      default: true, // For demo/mock flow student pays at booking
    },
    hasReview: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// One active booking per teacher per date and start time: the database enforces
// it so two concurrent requests cannot both book the same slot.
bookingSchema.index(
  { teacherId: 1, lessonDate: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['pending', 'confirmed', 'in_progress'] } } }
);
bookingSchema.index({ studentId: 1, lessonDate: 1 });
bookingSchema.index({ status: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
