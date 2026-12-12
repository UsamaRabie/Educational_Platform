import mongoose from 'mongoose';

export const isValidObjectId = (value) => Boolean(value) && mongoose.Types.ObjectId.isValid(String(value));

// Escapes user supplied text before it is used inside a RegExp, so search input
// cannot inject regex syntax or catastrophic backtracking.
export const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const isTimeString = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export const timeToMinutes = (value) => {
  const [h, m] = String(value).split(':').map(Number);
  return h * 60 + m;
};

// Parses a calendar date ("YYYY-MM-DD") as midnight in the server's local
// timezone. new Date('YYYY-MM-DD') would parse it as UTC midnight, which is the
// previous day for any timezone east of UTC and shifts the weekday.
export const parseDateOnly = (value) => {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);

    // Reject dates that only look valid: 2026-02-31 or 2026-13-45 would otherwise
    // silently roll over into another month.
    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

export const parsePagination = (query, { defaultLimit = 50, maxLimit = 200 } = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const requested = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(Math.max(1, requested), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};
