import { TeacherWallet } from '../models/TeacherWallet.js';
import { FinancialTransaction } from '../models/FinancialTransaction.js';
import { Payout } from '../models/Payout.js';
import { Booking } from '../models/Booking.js';
import { PlatformSettings } from '../models/PlatformSettings.js';
import { Notification } from '../models/Notification.js';
import { requestTeacherPayout, completeTeacherPayout, rejectTeacherPayout } from '../services/walletService.js';
import { logAudit } from '../services/auditService.js';

// @desc Admin Financial Overview
// @route GET /api/financial/admin-overview
export const getAdminFinancialOverview = async (req, res, next) => {
  try {
    const bookingTotals = await Booking.aggregate([
      { $match: { status: 'completed' } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$price' },
          totalCommission: { $sum: '$platformCommissionAmount' },
          totalTeacherEarnings: { $sum: '$teacherEarning' },
          count: { $sum: 1 },
        },
      },
    ]);

    const payoutTotals = await Payout.aggregate([
      {
        $group: {
          _id: '$status',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);

    let totalPendingPayouts = 0;
    let totalCompletedPayouts = 0;

    payoutTotals.forEach((p) => {
      if (p._id === 'pending') totalPendingPayouts = p.totalAmount;
      if (p._id === 'processed') totalCompletedPayouts = p.totalAmount;
    });

    const recentTransactions = await FinancialTransaction.find()
      .populate('teacherId', 'name avatar email')
      .populate('studentId', 'name avatar')
      .populate('bookingId')
      .sort({ createdAt: -1 })
      .limit(10);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);

    const monthlyTrends = await Booking.aggregate([
      {
        $match: {
          status: 'completed',
          createdAt: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          revenue: { $sum: '$price' },
          commission: { $sum: '$platformCommissionAmount' },
          teacherEarnings: { $sum: '$teacherEarning' },
          lessonsCount: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const settings = await PlatformSettings.findOne();

    res.status(200).json({
      success: true,
      data: {
        totalRevenue: bookingTotals[0]?.totalRevenue || 0,
        totalCommission: bookingTotals[0]?.totalCommission || 0,
        totalTeacherEarnings: bookingTotals[0]?.totalTeacherEarnings || 0,
        completedLessonsCount: bookingTotals[0]?.count || 0,
        totalPendingPayouts,
        totalCompletedPayouts,
        commissionRate: settings?.defaultCommissionRate || 20,
        currency: 'SAR',
        recentTransactions,
        monthlyTrends,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc Get teacher's wallet information
// @route GET /api/financial/my-wallet
export const getMyTeacherWallet = async (req, res, next) => {
  try {
    let wallet = await TeacherWallet.findOne({ teacherId: req.user._id });
    if (!wallet) {
      wallet = await TeacherWallet.create({ teacherId: req.user._id });
    }

    const transactions = await FinancialTransaction.find({ teacherId: req.user._id })
      .populate('bookingId')
      .sort({ createdAt: -1 })
      .limit(20);

    const payouts = await Payout.find({ teacherId: req.user._id }).sort({ requestedAt: -1 });

    res.status(200).json({
      success: true,
      data: {
        wallet,
        transactions,
        payouts,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc Teacher requests a payout (submits request; pending manual transfer by admin)
// @route POST /api/financial/request-payout
export const requestPayout = async (req, res, next) => {
  try {
    const { amount, payoutMethod, accountDetails } = req.body;

    const payout = await requestTeacherPayout(req.user._id, Number(amount), payoutMethod, accountDetails);

    await logAudit({
      actorId: req.user._id,
      action: 'REQUEST_PAYOUT',
      targetType: 'Payout',
      targetId: payout._id,
      details: { amount, payoutMethod },
      req,
    });

    res.status(201).json({
      success: true,
      message: 'تم إرسال طلب السحب بنجاح إلى الإدارة / Payout request submitted successfully',
      data: payout,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin get all payout requests
// @route GET /api/financial/payouts
export const getPayouts = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};

    const payouts = await Payout.find(filter)
      .populate('teacherId', 'name email phone avatar')
      .populate('processedBy', 'name')
      .sort({ requestedAt: -1 });

    res.status(200).json({
      success: true,
      count: payouts.length,
      data: payouts,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin confirms payout transfer (manually sent, auto-deducted from balance, real-time notification to teacher)
// @route PUT /api/financial/payouts/:id/process
export const processPayout = async (req, res, next) => {
  try {
    const { transactionReference, adminNotes } = req.body;
    const { payout, wallet } = await completeTeacherPayout(req.params.id, req.user._id, transactionReference);

    if (adminNotes) {
      payout.adminNotes = adminNotes;
      await payout.save();
    }

    // Create Notification in DB
    const notif = await Notification.create({
      recipientId: payout.teacherId,
      senderId: req.user._id,
      title: {
        ar: 'تم إرسال مستحقاتك المالية بنجاح! 💸',
        en: 'Payout Transferred Successfully! 💸',
      },
      message: {
        ar: `قام المشرف بتحويل مبلغ ${payout.amount} ${payout.currency} إلى حسابك برقم مرجع (${transactionReference || payout.payoutNumber}). تم تحديث رصيد محفظتك.`,
        en: `Admin transferred ${payout.amount} ${payout.currency} to your account with reference (${transactionReference || payout.payoutNumber}). Your wallet has been updated.`,
      },
      type: 'financial',
      link: '/teacher/earnings',
    });

    // Real-Time Socket Emission to Teacher
    if (req.io) {
      req.io.to(`user_${payout.teacherId}`).emit('new_notification', notif);
      req.io.to(`user_${payout.teacherId}`).emit('wallet_updated', {
        wallet,
        payout,
      });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'PROCESS_PAYOUT',
      targetType: 'Payout',
      targetId: payout._id,
      details: { transactionReference, amount: payout.amount },
      req,
    });

    res.status(200).json({
      success: true,
      message: 'تم تأكيد إرسال حساب المعلم وخصم المبلغ من محفظته بنجاح',
      data: payout,
    });
  } catch (error) {
    next(error);
  }
};

// @desc Admin rejects payout request (refunds amount to available balance)
// @route PUT /api/financial/payouts/:id/reject
export const rejectPayout = async (req, res, next) => {
  try {
    const { rejectionReason } = req.body;
    const { payout, wallet } = await rejectTeacherPayout(req.params.id, req.user._id, rejectionReason);

    // Create Notification in DB
    const notif = await Notification.create({
      recipientId: payout.teacherId,
      senderId: req.user._id,
      title: {
        ar: 'تحديث بخصوص طلب سحب الأرباح',
        en: 'Update on your Payout Request',
      },
      message: {
        ar: `عذراً، تم رفض طلب السحب بقيمة ${payout.amount} ${payout.currency}. السبب: ${rejectionReason || 'عدم صحة بيانات الحساب'}. تم إعادة المبلغ إلى رصيدك المتاح.`,
        en: `Your payout request of ${payout.amount} ${payout.currency} was rejected. Reason: ${rejectionReason || 'Invalid account details'}. Funds returned to available balance.`,
      },
      type: 'financial',
      link: '/teacher/earnings',
    });

    // Real-Time Socket Emission to Teacher
    if (req.io) {
      req.io.to(`user_${payout.teacherId}`).emit('new_notification', notif);
      req.io.to(`user_${payout.teacherId}`).emit('wallet_updated', { wallet });
    }

    res.status(200).json({
      success: true,
      message: 'تم رفض طلب السحب وإعادة المبلغ إلى رصيد المعلم المتاح',
      data: payout,
    });
  } catch (error) {
    next(error);
  }
};
