import { TeacherWallet } from '../models/TeacherWallet.js';
import { FinancialTransaction } from '../models/FinancialTransaction.js';
import { Booking } from '../models/Booking.js';
import { Payout } from '../models/Payout.js';

const round2 = (value) => Number(Number(value).toFixed(2));

// A user-facing rule violation, answered with 400 instead of a generic 500.
const domainError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const randomSuffix = () => Math.floor(1000 + Math.random() * 9000);

const incrementWallet = async (teacherId, increments) => {
  try {
    return await TeacherWallet.findOneAndUpdate(
      { teacherId },
      { $inc: increments },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error && error.code === 11000) {
      // Another request created the wallet first; retry the increment.
      return TeacherWallet.findOneAndUpdate({ teacherId }, { $inc: increments }, { new: true });
    }
    throw error;
  }
};

const clampPendingBalance = async (teacherId) => {
  await TeacherWallet.updateOne({ teacherId, pendingBalance: { $lt: 0 } }, { $set: { pendingBalance: 0 } });
};

// Credits the teacher's wallet for a completed lesson exactly once per booking.
// The FinancialTransaction row is the claim: a unique index on
// (bookingId, type=lesson_earning) makes a second concurrent credit fail with a
// duplicate key instead of paying twice, and the wallet is updated with a single
// atomic $inc instead of read-then-write.
export const creditTeacherWallet = async (bookingId) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw domainError('الدرس غير موجود / Booking not found', 404);
  }

  const earning = round2(booking.teacherEarning || 0);

  let transaction;
  try {
    transaction = await FinancialTransaction.create({
      transactionNumber: `TX-${Date.now()}-${randomSuffix()}`,
      bookingId: booking._id,
      studentId: booking.studentId,
      teacherId: booking.teacherId,
      type: 'lesson_earning',
      originalLessonPrice: booking.price,
      platformCommission: booking.platformCommissionAmount,
      teacherNetEarnings: earning,
      amount: earning,
      currency: booking.currency || 'SAR',
      status: 'completed',
      notes: `مستحقات درس مكتمل برقم مرجعي: ${booking.bookingReference}`,
    });
  } catch (error) {
    if (error && error.code === 11000) {
      // Already credited for this booking.
      return FinancialTransaction.findOne({ bookingId: booking._id, type: 'lesson_earning' });
    }
    throw error;
  }

  try {
    await incrementWallet(booking.teacherId, {
      totalEarned: earning,
      availableBalance: earning,
    });
  } catch (error) {
    // Do not leave a transaction behind if the balance update failed.
    await FinancialTransaction.deleteOne({ _id: transaction._id }).catch(() => {});
    throw error;
  }

  return transaction;
};

// Teacher submits a payout request (does not withdraw directly; admin must transfer manually and confirm).
// The balance check and the reservation happen in one conditional atomic update,
// so two concurrent requests can never both take the same money.
export const requestTeacherPayout = async (teacherId, amount, payoutMethod, accountDetails) => {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw domainError('المبلغ غير صالح / Invalid payout amount');
  }
  const requestedAmount = round2(numericAmount);

  const wallet = await TeacherWallet.findOne({ teacherId });
  if (!wallet) {
    throw domainError('محفظة المعلم غير موجودة / Teacher wallet not found', 404);
  }

  const reserved = await TeacherWallet.findOneAndUpdate(
    { teacherId, availableBalance: { $gte: requestedAmount } },
    { $inc: { availableBalance: -requestedAmount, pendingBalance: requestedAmount } },
    { new: true }
  );

  if (!reserved) {
    throw domainError('الرصيد المتاح غير كافٍ لطلب سحب هذا المبلغ / Insufficient available balance');
  }

  try {
    const payout = await Payout.create({
      payoutNumber: `PAY-${Date.now()}-${randomSuffix()}`,
      teacherId,
      amount: requestedAmount,
      currency: wallet.currency || 'SAR',
      payoutMethod,
      accountDetails,
      status: 'pending',
    });

    return payout;
  } catch (error) {
    // Give the reserved money back if the payout request could not be stored.
    await TeacherWallet.updateOne(
      { teacherId },
      { $inc: { availableBalance: requestedAmount, pendingBalance: -requestedAmount } }
    ).catch(() => {});
    await clampPendingBalance(teacherId);
    throw error;
  }
};

// Admin completes/confirms manual payout to teacher -> permanently deducts from pending balance, adds to totalWithdrawn
export const completeTeacherPayout = async (payoutId, adminUserId, transactionReference = '') => {
  const payout = await Payout.findOneAndUpdate(
    { _id: payoutId, status: 'pending' },
    {
      $set: {
        status: 'processed',
        processedAt: new Date(),
        processedBy: adminUserId,
        transactionReference,
      },
    },
    { new: true }
  );

  if (!payout) {
    throw domainError('طلب السحب غير صالح أو تمت معالجته بالفعل / Invalid or already processed payout request', 409);
  }

  const wallet = await TeacherWallet.findOneAndUpdate(
    { teacherId: payout.teacherId },
    { $inc: { pendingBalance: -payout.amount, totalWithdrawn: payout.amount } },
    { new: true }
  );
  await clampPendingBalance(payout.teacherId);

  await FinancialTransaction.create({
    transactionNumber: `TX-OUT-${Date.now()}-${randomSuffix()}`,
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
  const payout = await Payout.findOneAndUpdate(
    { _id: payoutId, status: 'pending' },
    {
      $set: {
        status: 'rejected',
        processedAt: new Date(),
        processedBy: adminUserId,
        adminNotes: rejectionReason,
      },
    },
    { new: true }
  );

  if (!payout) {
    throw domainError('طلب السحب غير صالح أو تمت معالجته مسبقاً', 409);
  }

  const wallet = await TeacherWallet.findOneAndUpdate(
    { teacherId: payout.teacherId },
    { $inc: { pendingBalance: -payout.amount, availableBalance: payout.amount } },
    { new: true }
  );
  await clampPendingBalance(payout.teacherId);

  return { payout, wallet };
};
