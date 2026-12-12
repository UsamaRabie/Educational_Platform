import { Booking } from '../models/Booking.js';
import { LiveSession } from '../models/LiveSession.js';
import { creditTeacherWallet } from './walletService.js';

// A booking may only move to "completed" from one of these states.
// Cancelled / no_show / already completed bookings never credit the wallet.
export const COMPLETABLE_BOOKING_STATUSES = ['pending', 'confirmed', 'in_progress'];

// Single place where a lesson is finished, used by the HTTP API and the socket
// handler. The status transition is a single conditional update, so concurrent
// requests cannot complete the same booking twice, and the wallet credit itself
// is idempotent per booking.
export const completeLesson = async (bookingId) => {
  const booking = await Booking.findOneAndUpdate(
    { _id: bookingId, status: { $in: COMPLETABLE_BOOKING_STATUSES } },
    { $set: { status: 'completed' } },
    { new: true }
  );

  if (!booking) {
    return { booking: null, credited: false };
  }

  await LiveSession.findOneAndUpdate(
    { bookingId: booking._id },
    { status: 'completed', actualEndTime: new Date() }
  );

  await creditTeacherWallet(booking._id);
  return { booking, credited: true };
};
