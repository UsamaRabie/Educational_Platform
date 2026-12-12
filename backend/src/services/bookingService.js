import { Booking } from '../models/Booking.js';
import { Availability } from '../models/Availability.js';
import { isTimeString, timeToMinutes, parseDateOnly } from '../middleware/validate.js';

const startOfDayOf = (dateObj) => new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());

export const checkSlotAvailability = async ({ teacherId, lessonDate, startTime, endTime }) => {
  // 1. Validate the requested window itself
  if (!isTimeString(startTime) || !isTimeString(endTime)) {
    return {
      available: false,
      reason: 'صيغة الوقت غير صالحة، استخدم HH:MM / Invalid time format, expected HH:MM',
    };
  }

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  if (endMinutes <= startMinutes) {
    return {
      available: false,
      reason: 'وقت النهاية يجب أن يكون بعد وقت البداية / End time must be after start time',
    };
  }

  const dateObj = parseDateOnly(lessonDate);
  if (!dateObj) {
    return { available: false, reason: 'تاريخ الدرس غير صالح / Invalid lesson date' };
  }

  const startOfDay = startOfDayOf(dateObj);
  const endOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 23, 59, 59);

  // 2. No bookings in the past
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (startOfDay < today) {
    return {
      available: false,
      reason: 'لا يمكن حجز موعد في تاريخ ماضٍ / Cannot book a lesson in the past',
    };
  }

  // 3. Check for overlapping bookings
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

  const dayOfWeek = dateObj.getDay(); // 0 is Sunday, 6 is Saturday
  const availability = await Availability.findOne({ teacherId, dayOfWeek });

  // 4. Check if the day is blocked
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

  // 5. The requested window must sit inside one of the teacher's published slots.
  // When the teacher has published no slots for that weekday there is nothing to
  // compare against, so the conflict and blocked-date checks above stand alone.
  const publishedSlots = (availability?.slots || []).filter((slot) => slot.isAvailable !== false);
  if (publishedSlots.length > 0) {
    const insidePublishedSlot = publishedSlots.some((slot) => {
      if (!isTimeString(slot.startTime) || !isTimeString(slot.endTime)) return false;
      return timeToMinutes(slot.startTime) <= startMinutes && timeToMinutes(slot.endTime) >= endMinutes;
    });

    if (!insidePublishedSlot) {
      return {
        available: false,
        reason: 'الموعد المطلوب خارج أوقات المعلم المنشورة / Requested time is outside the teacher published slots',
      };
    }
  }

  return {
    available: true,
  };
};
