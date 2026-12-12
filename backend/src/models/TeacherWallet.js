import mongoose from 'mongoose';

const teacherWalletSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    totalEarned: {
      type: Number,
      default: 0,
      min: 0,
    },
    availableBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    pendingBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalWithdrawn: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      default: 'SAR',
    },
    bankDetails: {
      accountHolderName: { type: String, default: '' },
      bankName: { type: String, default: '' },
      iban: { type: String, default: '' },
      stcPayNumber: { type: String, default: '' },
    },
  },
  {
    timestamps: true,
  }
);

export const TeacherWallet = mongoose.model('TeacherWallet', teacherWalletSchema);
