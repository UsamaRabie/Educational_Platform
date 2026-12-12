import { TeacherWallet } from '../models/TeacherWallet.js';
import { FinancialTransaction } from '../models/FinancialTransaction.js';
import { Booking } from '../models/Booking.js';
import { Payout } from '../models/Payout.js';

export const creditTeacherWallet = async (bookingId) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new Error('الدرس غير موجود / Booking not found');
  }

  // Check if financial transaction already recorded for this booking
  const existingTx = await FinancialTransaction.findOne({
    bookingId: booking._id,
    type: 'lesson_earning',
  });

  if (existingTx) {
    return existingTx; // Already credited
  }

  // Atomically find or create teacher wallet
  let wallet = await TeacherWallet.findOne({ teacherId: booking.teacherId });
  if (!wallet) {
    wallet = await TeacherWallet.create({
      teacherId: booking.teacherId,
      availableBalance: 0,
      totalEarned: 0,
      pendingBalance: 0,
      totalWithdrawn: 0,
    });
  }

  // Increment wallet balances
  wallet.totalEarned = Number((wallet.totalEarned + booking.teacherEarning).toFixed(2));
  wallet.availableBalance = Number((wallet.availableBalance + booking.teacherEarning).toFixed(2));
  await wallet.save();

  // Create immutable FinancialTransaction record
  const txNumber = `TX-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const transaction = await FinancialTransaction.create({
    transactionNumber: txNumber,
    bookingId: booking._id,
    studentId: booking.studentId,
    teacherId: booking.teacherId,
    type: 'lesson_earning',
    originalLessonPrice: booking.price,
    platformCommission: booking.platformCommissionAmount,
    teacherNetEarnings: booking.teacherEarning,
    amount: booking.teacherEarning,
    currency: booking.currency || 'SAR',
    status: 'completed',
    notes: `مستحقات درس مكتمل برقم مرجعي: ${booking.bookingReference}`,
  });

  return transaction;
};

// Teacher submits a payout request (does not withdraw directly; admin must transfer manually and confirm)
export const requestTeacherPayout = async (teacherId, amount, payoutMethod, accountDetails) => {
  const wallet = await TeacherWallet.findOne({ teacherId });
  if (!wallet) {
    throw new Error('محفظة المعلم غير موجودة / Teacher wallet not found');
  }

  if (amount <= 0 || amount > wallet.availableBalance) {
    throw new Error('الرصيد المتاح غير كافٍ لطلب سحب هذا المبلغ / Insufficient available balance');
  }

  // Move amount from available to pending while admin reviews and transfers
  wallet.availableBalance = Number((wallet.availableBalance - amount).toFixed(2));
  wallet.pendingBalance = Number((wallet.pendingBalance + amount).toFixed(2));
  await wallet.save();

  const payoutNumber = `PAY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const payout = await Payout.create({
    payoutNumber,
    teacherId,
    amount,
    currency: wallet.currency || 'SAR',
    payoutMethod,
    accountDetails,
    status: 'pending',
  });

  return payout;
};

// Admin completes/confirms manual payout to teacher -> permanently deducts from pending balance, adds to totalWithdrawn
export const completeTeacherPayout = async (payoutId, adminUserId, transactionReference = '') => {
  const payout = await Payout.findById(payoutId);
  if (!payout || payout.status !== 'pending') {
    throw new Error('طلب السحب غير صالح أو تمت معالجته بالفعل / Invalid or already processed payout request');
  }

  const wallet = await TeacherWallet.findOne({ teacherId: payout.teacherId });
  if (wallet) {
    wallet.pendingBalance = Math.max(0, Number((wallet.pendingBalance - payout.amount).toFixed(2)));
    wallet.totalWithdrawn = Number((wallet.totalWithdrawn + payout.amount).toFixed(2));
    await wallet.save();
  }

  payout.status = 'processed';
  payout.processedAt = new Date();
  payout.processedBy = adminUserId;
  payout.transactionReference = transactionReference;
  await payout.save();

  // Create immutable FinancialTransaction record
  const txNumber = `TX-OUT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  await FinancialTransaction.create({
    transactionNumber: txNumber,
    teacherId: payout.teacherId,
    type: 'payout',
    amount: payout.amount,
    currency: payout.currency,
    status: 'completed',
    notes: `تم تحويل مستحقات المعلم بنجاح برقم مرجع: ${transactionReference || payout.payoutNumber}`,
  });

  return { payout, wallet };
};

// Admin rejects payout request -> refunds pending balance back to availableBalance
export const rejectTeacherPayout = async (payoutId, adminUserId, rejectionReason = '') => {
  const payout = await Payout.findById(payoutId);
  if (!payout || payout.status !== 'pending') {
    throw new Error('طلب السحب غير صالح أو تمت معالجته مسبقاً');
  }

  const wallet = await TeacherWallet.findOne({ teacherId: payout.teacherId });
  if (wallet) {
    wallet.pendingBalance = Math.max(0, Number((wallet.pendingBalance - payout.amount).toFixed(2)));
    wallet.availableBalance = Number((wallet.availableBalance + payout.amount).toFixed(2));
    await wallet.save();
  }

  payout.status = 'rejected';
  payout.processedAt = new Date();
  payout.processedBy = adminUserId;
  payout.adminNotes = rejectionReason;
  await payout.save();

  return { payout, wallet };
};
