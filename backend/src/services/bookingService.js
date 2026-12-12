import { Booking } from '../models/Booking.js';
import { Availability } from '../models/Availability.js';

export const checkSlotAvailability = async ({ teacherId, lessonDate, startTime, endTime }) => {
  const dateObj = new Date(lessonDate);
  // Set to start of day for consistent comparison
  const startOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const endOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 23, 59, 59);

  // 1. Check for overlapping bookings
  const conflictingBooking = await Booking.findOne({
    teacherId,
    lessonDate: { $gte: startOfDay, $lte: endOfDay },
    status: { $in: ['confirmed', 'in_progress', 'pending'] },
    $or: [
      // Starts inside new slot
      { startTime: { $gte: startTime, $lt: endTime } },
      // Ends inside new slot
      { endTime: { $gt: startTime, $lte: endTime } },
      // Encompasses new slot
      { startTime: { $lte: startTime }, endTime: { $gte: endTime } },
    ],
  });

  if (conflictingBooking) {
    return {
      available: false,
      reason: 'يوجد درس محجوز بالفعل في هذا التوقيت / Time slot already booked',
    };
  }

  // 2. Check if the day is blocked
  const dayOfWeek = dateObj.getDay(); // 0 is Sunday, 6 is Saturday
  const availability = await Availability.findOne({ teacherId, dayOfWeek });

  if (availability && availability.blockedDates && availability.blockedDates.length > 0) {
    const isDateBlocked = availability.blockedDates.some((blocked) => {
      const bDate = new Date(blocked);
      return (
        bDate.getFullYear() === dateObj.getFullYear() &&
        bDate.getMonth() === dateObj.getMonth() &&
        bDate.getDate() === dateObj.getDate()
      );
    });

    if (isDateBlocked) {
      return {
        available: false,
        reason: 'هذا اليوم محجوب من قبل المعلم / Teacher is unavailable on this date',
      };
    }
  }

  return {
    available: true,
  };
};
