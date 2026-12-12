/**
 * Time utility functions for 12-hour AM/PM formatting and conversions across Alm Platform.
 */

/**
 * Format a 24-hour time string ("HH:mm" or "HH:mm:ss") or Date to 12-hour format with صباحاً / مساءً.
 * @param {string|Date} time - "17:30", "09:00", or Date object
 * @param {'ar'|'en'} lang - Language code ('ar' by default)
 * @returns {string} e.g. "05:30 مساءً" or "09:00 صباحاً"
 */
export const format12Hour = (time, lang = 'ar') => {
  if (!time) return '';

  let hours = 0;
  let minutes = 0;

  if (time instanceof Date) {
    hours = time.getHours();
    minutes = time.getMinutes();
  } else if (typeof time === 'string') {
    // Check if it's already in 12-hour format containing صباحا/مساء or AM/PM
    if (time.includes('صباح') || time.includes('مساء') || /am|pm/i.test(time)) {
      return time;
    }
    const parts = time.trim().split(':');
    if (parts.length < 2) return time;
    hours = parseInt(parts[0], 10);
    minutes = parseInt(parts[1], 10);
  } else {
    return String(time);
  }

  if (isNaN(hours) || isNaN(minutes)) return String(time);

  const isPm = hours >= 12;
  const hour12 = hours % 12 || 12;
  const minuteStr = String(minutes).padStart(2, '0');
  const hourStr = String(hour12).padStart(2, '0');

  const period = lang === 'ar' ? (isPm ? 'مساءً' : 'صباحاً') : (isPm ? 'PM' : 'AM');

  return `${hourStr}:${minuteStr} ${period}`;
};

/**
 * Format a time range from 24-hour strings into a clean 12-hour range string.
 * @param {string} startTime - "17:30"
 * @param {string} endTime - "18:30"
 * @param {'ar'|'en'} lang - 'ar' by default
 * @returns {string} e.g. "05:30 مساءً - 06:30 مساءً"
 */
export const formatSlotRange12Hour = (startTime, endTime, lang = 'ar') => {
  if (!startTime) return '';
  const startFmt = format12Hour(startTime, lang);
  if (!endTime) return startFmt;
  const endFmt = format12Hour(endTime, lang);
  return `${startFmt} - ${endFmt}`;
};

/**
 * Convert 12-hour components (hour 1-12, minute 0-59, period AM/PM) to 24-hour "HH:mm".
 * @param {number|string} hour12 - e.g. 5
 * @param {number|string} minute - e.g. 30
 * @param {'AM'|'PM'|'صباحاً'|'مساءً'} period - AM or PM
 * @returns {string} e.g. "17:30"
 */
export const parse12HourTo24 = (hour12, minute, period) => {
  const h = parseInt(hour12, 10) || 12;
  const m = parseInt(minute, 10) || 0;
  const isPm = String(period).toUpperCase() === 'PM' || String(period).includes('مساء');

  let h24 = (h % 12) + (isPm ? 12 : 0);
  if (h24 === 24) h24 = 0;

  return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

/**
 * Break down a 24-hour "HH:mm" time string into 12-hour components.
 * @param {string} time24 - e.g. "17:30"
 * @returns {{ hour12: number, minute: number, period: 'AM'|'PM', periodAr: 'صباحاً'|'مساءً' }}
 */
export const parse24To12 = (time24) => {
  if (!time24) return { hour12: 12, minute: 0, period: 'AM', periodAr: 'صباحاً' };
  const parts = String(time24).split(':');
  const h24 = parseInt(parts[0], 10) || 0;
  const minute = parseInt(parts[1], 10) || 0;

  const isPm = h24 >= 12;
  const hour12 = h24 % 12 || 12;

  return {
    hour12,
    minute,
    period: isPm ? 'PM' : 'AM',
    periodAr: isPm ? 'مساءً' : 'صباحاً',
  };
};

/**
 * Add minutes (default 60 for 1-hour session) to a 24-hour "HH:mm" string.
 * @param {string} time24 - e.g. "17:30"
 * @param {number} durationMinutes - e.g. 60
 * @returns {string} e.g. "18:30"
 */
export const addMinutesTo24Time = (time24, durationMinutes = 60) => {
  if (!time24) return '17:00';
  const parts = String(time24).split(':');
  let h = parseInt(parts[0], 10) || 0;
  let m = parseInt(parts[1], 10) || 0;

  m += durationMinutes;
  h += Math.floor(m / 60);
  m = m % 60;
  h = h % 24;

  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
