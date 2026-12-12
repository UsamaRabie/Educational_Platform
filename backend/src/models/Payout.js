import mongoose from 'mongoose';

const payoutSchema = new mongoose.Schema(
  {
    payoutNumber: {
      type: String,
      unique: true,
      required: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    currency: {
      type: String,
      default: 'SAR',
    },
    payoutMethod: {
      type: String,
      enum: ['bank_transfer', 'stc_pay', 'paypal'],
      default: 'bank_transfer',
    },
    accountDetails: {
      bankName: String,
      accountHolderName: String,
      iban: String,
      stcPayNumber: String,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'processed'],
      default: 'pending',
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    processedAt: Date,
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    transactionReference: {
      type: String,
      default: '',
    },
    adminNotes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

export const Payout = mongoose.model('Payout', payoutSchema);
