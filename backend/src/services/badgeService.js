import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { resolveBadge } from '../config/badges.js';

// Real activity per teacher, in two queries regardless of how many teachers are
// being listed: completed lessons from bookings, rating from reviews.
export const getTeacherStats = async (teacherIds = []) => {
  const stats = new Map();
  if (!teacherIds.length) return stats;

  const ids = teacherIds.map((id) => String(id));
  ids.forEach((id) => stats.set(id, { completedLessons: 0, reviewCount: 0, averageRating: 0 }));

  const [lessonRows, reviewRows] = await Promise.all([
    Booking.aggregate([
      { $match: { teacherId: { $in: teacherIds }, status: 'completed' } },
      { $group: { _id: '$teacherId', completedLessons: { $sum: 1 } } },
    ]),
    Review.aggregate([
      { $match: { teacherId: { $in: teacherIds } } },
      { $group: { _id: '$teacherId', reviewCount: { $sum: 1 }, averageRating: { $avg: '$rating' } } },
    ]),
  ]);

  lessonRows.forEach((row) => {
    const entry = stats.get(String(row._id));
    if (entry) entry.completedLessons = row.completedLessons;
  });

  reviewRows.forEach((row) => {
    const entry = stats.get(String(row._id));
    if (entry) {
      entry.reviewCount = row.reviewCount;
      entry.averageRating = row.averageRating;
    }
  });

  return stats;
};

// Attaches a computed badge (and the stats it came from) to each teacher object.
// The teacher id is read from `userId`, which is populated in every listing.
export const attachBadges = async (teachers = []) => {
  const ids = teachers.map((teacher) => teacher.userId?._id || teacher.userId).filter(Boolean);
  const stats = await getTeacherStats(ids);

  return teachers.map((teacher) => {
    const id = String(teacher.userId?._id || teacher.userId);
    const entry = stats.get(id) || { completedLessons: 0, reviewCount: 0, averageRating: 0 };
    const plain = typeof teacher.toObject === 'function' ? teacher.toObject() : teacher;

    return {
      ...plain,
      badge: resolveBadge(entry),
    };
  });
};

// Single teacher: same computation for one id.
export const attachBadgeToProfile = async (profile) => {
  const teacherId = profile?.userId?._id || profile?.userId;
  if (!teacherId) return profile;

  const stats = await getTeacherStats([teacherId]);
  const entry = stats.get(String(teacherId)) || { completedLessons: 0, reviewCount: 0, averageRating: 0 };
  const plain = typeof profile.toObject === 'function' ? profile.toObject() : profile;

  return { ...plain, badge: resolveBadge(entry) };
};
