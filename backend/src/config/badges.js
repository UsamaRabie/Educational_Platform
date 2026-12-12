// Teacher badge ladder.
//
// One place for the rules and thresholds. A badge is always computed from real
// activity (completed lessons and reviews); it is never stored on the teacher and
// never accepted from a request, so a teacher cannot claim or edit one.
//
// Highest tier first: the first rule that matches wins.

export const BADGE_RULES = [
  {
    key: 'expert',
    tier: 4,
    label: { ar: 'خبير', en: 'Expert' },
    description: {
      ar: 'معلم بخبرة طويلة على المنصة وتقييمات ممتازة',
      en: 'Long track record on the platform with excellent ratings',
    },
    color: '#7C3AED',
    minCompletedLessons: 50,
    minReviews: 15,
    minRating: 4.5,
  },
  {
    key: 'top_rated',
    tier: 3,
    label: { ar: 'الأعلى تقييماً', en: 'Top rated' },
    description: {
      ar: 'تقييم عالٍ مبني على عدد كافٍ من التقييمات',
      en: 'A high rating built on a real number of reviews',
    },
    color: '#C8802E',
    minCompletedLessons: 0,
    minReviews: 10,
    minRating: 4.5,
  },
  {
    key: 'trusted',
    tier: 2,
    label: { ar: 'معلم موثوق', en: 'Trusted' },
    description: {
      ar: 'عدد كبير من الدروس المكتملة وتقييم جيد',
      en: 'A solid number of completed lessons with good ratings',
    },
    color: '#0F766E',
    minCompletedLessons: 20,
    minReviews: 5,
    minRating: 4.0,
  },
  {
    key: 'rising',
    tier: 1,
    label: { ar: 'معلم صاعد', en: 'Rising' },
    description: {
      ar: 'أكمل دروساً فعلية على المنصة',
      en: 'Has completed real lessons on the platform',
    },
    color: '#2563EB',
    minCompletedLessons: 5,
    minReviews: 0,
    minRating: 0,
  },
  {
    key: 'new',
    tier: 0,
    label: { ar: 'معلم جديد', en: 'New teacher' },
    description: {
      ar: 'معتمد على المنصة ولم يكمل خمسة دروس بعد',
      en: 'Approved on the platform and has not completed five lessons yet',
    },
    color: '#6B7280',
    minCompletedLessons: 0,
    minReviews: 0,
    minRating: 0,
  },
];

const badgeOf = (rule, stats) => ({
  key: rule.key,
  tier: rule.tier,
  label: rule.label,
  description: rule.description,
  color: rule.color,
  // The rule behind the badge, so the UI can explain it instead of decorating.
  rule: {
    minCompletedLessons: rule.minCompletedLessons,
    minReviews: rule.minReviews,
    minRating: rule.minRating,
  },
  stats,
});

// A teacher with no reviews has no rating: the stored default (5) must not count
// towards a rating tier.
export const resolveBadge = ({ completedLessons = 0, reviewCount = 0, averageRating = 0 } = {}) => {
  const stats = {
    completedLessons: Number(completedLessons) || 0,
    reviewCount: Number(reviewCount) || 0,
    averageRating: Number(reviewCount) > 0 ? Number(Number(averageRating).toFixed(2)) : 0,
  };

  const rule =
    BADGE_RULES.find(
      (candidate) =>
        stats.completedLessons >= candidate.minCompletedLessons &&
        stats.reviewCount >= candidate.minReviews &&
        stats.averageRating >= candidate.minRating
    ) || BADGE_RULES[BADGE_RULES.length - 1];

  return badgeOf(rule, stats);
};

// Order used by every teacher listing: badge tier, then rating, then completed
// lessons, then name.
export const compareByBadge = (a, b) => {
  const tierDiff = (b.badge?.tier || 0) - (a.badge?.tier || 0);
  if (tierDiff !== 0) return tierDiff;

  const ratingDiff = (b.badge?.stats?.averageRating || 0) - (a.badge?.stats?.averageRating || 0);
  if (ratingDiff !== 0) return ratingDiff;

  const lessonsDiff = (b.badge?.stats?.completedLessons || 0) - (a.badge?.stats?.completedLessons || 0);
  if (lessonsDiff !== 0) return lessonsDiff;

  return String(a.userId?.name || '').localeCompare(String(b.userId?.name || ''), 'ar');
};
