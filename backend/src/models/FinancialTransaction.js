import mongoose from 'mongoose';

const financialTransactionSchema = new mongoose.Schema(
  {
    transactionNumber: {
      type: String,
      required: true,
      unique: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['lesson_earning', 'payout', 'platform_commission', 'refund'],
      required: true,
    },
    originalLessonPrice: {
      type: Number,
      default: 0,
    },
    platformCommission: {
      type: Number,
      default: 0,
    },
    teacherNetEarnings: {
      type: Number,
      default: 0,
    },
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'SAR',
    },
    status: {
      type: String,
      enum: ['completed', 'pending', 'cancelled'],
      default: 'completed',
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// A booking can be credited to the teacher only once.
financialTransactionSchema.index(
  { bookingId: 1, type: 1 },
  { unique: true, partialFilterExpression: { type: 'lesson_earning' } }
);
financialTransactionSchema.index({ teacherId: 1, createdAt: -1 });
financialTransactionSchema.index({ type: 1, createdAt: -1 });

export const FinancialTransaction = mongoose.model('FinancialTransaction', financialTransactionSchema);
