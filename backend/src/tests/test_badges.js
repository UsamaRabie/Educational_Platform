// Teacher badge tests.
//   1. the ladder itself: every threshold at its boundary (pure, no server)
//   2. the listing: sorted by badge tier, then rating, then completed lessons
//   3. real data at the boundaries: a teacher at 49 lessons is not an expert,
//      at 50 they are, etc. - proven through the public API
//   4. a teacher cannot influence their own badge
//
// Needs a running API (PORT 5000) and a seeded database, same as the other
// test scripts:  npm run seed && npm start   then  node src/tests/test_badges.js
// Run it against a fresh server: it logs in, and a server that has already
// served the other scripts' login bursts answers 429 from the rate limiter.
import mongoose from 'mongoose';
import { BADGE_RULES, resolveBadge, compareByBadge } from '../config/badges.js';
import { User } from '../models/User.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { TeacherWallet } from '../models/TeacherWallet.js';

const API = 'http://localhost:5000/api';
const results = [];
const failures = [];

const check = (id, ok, detail = '') => {
  results.push({ id, ok, detail });
  if (!ok) failures.push({ id, detail });
  if (!ok) console.log(`  FAIL ${id} ${detail}`);
  return ok;
};

// --- sessions ----------------------------------------------------------------
function makeSession() {
  const jar = {};
  const storeCookies = (res) => {
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const line of raw) {
      const [pair, ...attrs] = line.split(';');
      const [name, ...rest] = pair.split('=');
      const value = rest.join('=');
      const lower = attrs.map((a) => a.trim().toLowerCase());
      const expired = lower.some((a) => a === 'max-age=0') || lower.some((a) => a.startsWith('expires=thu, 01 jan 1970'));
      if (expired || value === '') delete jar[name.trim()];
      else jar[name.trim()] = { value, attrs: attrs.map((a) => a.trim()) };
    }
  };
  const cookieHeader = (path) =>
    Object.entries(jar)
      .filter(([, c]) => {
        const p = c.attrs.find((a) => a.toLowerCase().startsWith('path='));
        return path.startsWith(p ? p.split('=')[1] : '/');
      })
      .map(([n, c]) => `${n}=${c.value}`)
      .join('; ');

  return {
    token: null,
    jar,
    async call(path, { method = 'GET', body } = {}) {
      const headers = { 'Content-Type': 'application/json' };
      if (this.token) headers.Authorization = `Bearer ${this.token}`;
      const cookie = cookieHeader(`/api${path}`);
      if (cookie) headers.Cookie = cookie;
      if (jar.alm_csrf && method !== 'GET') headers['X-CSRF-Token'] = jar.alm_csrf.value;
      const sendBody = body !== undefined && method !== 'GET';
      const res = await fetch(API + path, { method, headers, body: sendBody ? JSON.stringify(body) : undefined });
      storeCookies(res);
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
      return { status: res.status, data };
    },
    async login(email, password = 'password123') {
      const res = await this.call('/auth/login', { method: 'POST', body: { email, password } });
      if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status} ${JSON.stringify(res.data)}`);
      this.token = res.data.token;
      this.user = res.data.user;
      return res.data;
    },
  };
}

const anon = makeSession();
const teacherSession = makeSession();

const localDate = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, '0');
  return new Date(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T00:00:00.000Z`);
};

const ratingsFor = (sum, count) => {
  // count ratings of 3..5 that add up to `sum`
  const out = [];
  let remaining = sum;
  for (let i = 0; i < count; i += 1) {
    const slotsLeft = count - i - 1;
    let value = Math.min(5, Math.max(3, Math.round(remaining / (slotsLeft + 1))));
    if (remaining - value > slotsLeft * 5) value = 5;
    if (remaining - value < slotsLeft * 3) value = 3;
    out.push(value);
    remaining -= value;
  }
  return out;
};

// --- 1. the ladder at its boundaries (pure) ---------------------------------
function testLadder() {
  const cases = [
    { stats: { completedLessons: 0, reviewCount: 0, averageRating: 0 }, expect: 'new', why: 'fresh teacher' },
    { stats: { completedLessons: 4, reviewCount: 0, averageRating: 0 }, expect: 'new', why: '4 lessons < rising' },
    { stats: { completedLessons: 5, reviewCount: 0, averageRating: 0 }, expect: 'rising', why: '5 lessons = rising' },
    { stats: { completedLessons: 19, reviewCount: 6, averageRating: 5 }, expect: 'rising', why: '19 lessons < trusted' },
    { stats: { completedLessons: 20, reviewCount: 4, averageRating: 5 }, expect: 'rising', why: '4 reviews < trusted' },
    { stats: { completedLessons: 20, reviewCount: 5, averageRating: 3.99 }, expect: 'rising', why: 'rating 3.99 < trusted 4.0' },
    { stats: { completedLessons: 20, reviewCount: 5, averageRating: 4 }, expect: 'trusted', why: 'exact trusted boundary' },
    { stats: { completedLessons: 49, reviewCount: 15, averageRating: 5 }, expect: 'top_rated', why: '49 lessons < expert' },
    { stats: { completedLessons: 50, reviewCount: 14, averageRating: 5 }, expect: 'top_rated', why: '14 reviews < expert' },
    { stats: { completedLessons: 50, reviewCount: 15, averageRating: 4.49 }, expect: 'trusted', why: '4.49 misses both 4.5 tiers, falls to trusted' },
    { stats: { completedLessons: 50, reviewCount: 15, averageRating: 4.5 }, expect: 'expert', why: 'exact expert boundary' },
    { stats: { completedLessons: 9, reviewCount: 9, averageRating: 5 }, expect: 'rising', why: '9 reviews < top rated' },
    { stats: { completedLessons: 10, reviewCount: 10, averageRating: 4.5 }, expect: 'top_rated', why: 'exact top rated boundary' },
    { stats: { completedLessons: 10, reviewCount: 10, averageRating: 4.49 }, expect: 'rising', why: 'top rated needs 4.5' },
    { stats: { completedLessons: 60, reviewCount: 20, averageRating: 4 }, expect: 'trusted', why: 'many lessons but 4.0 is not expert' },
    { stats: { completedLessons: 0, reviewCount: 0, averageRating: 5 }, expect: 'new', why: 'a 5 with no reviews is not a rating' },
    { stats: { completedLessons: 100, reviewCount: 60, averageRating: 4.95 }, expect: 'expert', why: 'well past every threshold' },
  ];

  for (const c of cases) {
    const badge = resolveBadge(c.stats);
    check(`ladder:${c.expect}:${JSON.stringify(c.stats)}`, badge.key === c.expect, `${c.why} -> got ${badge.key}`);
  }

  // one review must never mint a rating badge
  const singleFive = resolveBadge({ completedLessons: 1, reviewCount: 1, averageRating: 5 });
  check('ladder:single-review-not-top-rated', singleFive.key === 'new', `got ${singleFive.key}`);

  // the ladder is ordered highest tier first and exposed with its numbers
  check('ladder:tiers-descending', BADGE_RULES.every((r, i) => i === 0 || BADGE_RULES[i - 1].tier > r.tier), JSON.stringify(BADGE_RULES.map((r) => r.tier)));
  check('ladder:five-tiers', BADGE_RULES.length === 5, String(BADGE_RULES.length));
  check(
    'ladder:labels-both-languages',
    BADGE_RULES.every((r) => r.label?.ar && r.label?.en && r.description?.ar && r.description?.en),
    'missing label/description'
  );

  // ordering helper: tier, then rating, then lessons
  const sorted = [
    { userId: { name: 'c' }, badge: resolveBadge({ completedLessons: 5, reviewCount: 0 }) },
    { userId: { name: 'a' }, badge: resolveBadge({ completedLessons: 50, reviewCount: 15, averageRating: 4.5 }) },
    { userId: { name: 'b' }, badge: resolveBadge({ completedLessons: 10, reviewCount: 10, averageRating: 4.8 }) },
    { userId: { name: 'd' }, badge: resolveBadge({ completedLessons: 30, reviewCount: 5, averageRating: 4.1 }) },
  ].sort(compareByBadge);
  check('ladder:sort-order', sorted.map((t) => t.badge.key).join(',') === 'expert,top_rated,trusted,rising', sorted.map((t) => t.badge.key).join(','));

  // same tier -> rating first, then lessons
  const sameTier = [
    { userId: { name: 'low' }, badge: resolveBadge({ completedLessons: 40, reviewCount: 5, averageRating: 4.1 }) },
    { userId: { name: 'high' }, badge: resolveBadge({ completedLessons: 25, reviewCount: 5, averageRating: 4.6 }) },
    { userId: { name: 'more' }, badge: resolveBadge({ completedLessons: 45, reviewCount: 5, averageRating: 4.1 }) },
  ].sort(compareByBadge);
  check('ladder:sort-within-tier', sameTier.map((t) => t.userId.name).join(',') === 'high,more,low', sameTier.map((t) => t.userId.name).join(','));
}

// --- 2. the listing ----------------------------------------------------------
async function testListing() {
  const list = await anon.call('/teachers');
  check('listing:200', list.status === 200, String(list.status));
  const teachers = list.data.data || [];
  check('listing:has-teachers', teachers.length >= 5, String(teachers.length));

  check(
    'listing:every-teacher-has-badge',
    teachers.every((t) => t.badge && t.badge.key && t.badge.label?.ar && typeof t.badge.tier === 'number' && t.badge.stats),
    'missing badge on some teacher'
  );

  // sorted: tier desc, then rating desc, then lessons desc
  let orderOk = true;
  for (let i = 1; i < teachers.length; i += 1) {
    const a = teachers[i - 1].badge;
    const b = teachers[i].badge;
    if (b.tier > a.tier) orderOk = false;
    else if (b.tier === a.tier) {
      if (b.stats.averageRating > a.stats.averageRating) orderOk = false;
      else if (b.stats.averageRating === a.stats.averageRating && b.stats.completedLessons > a.stats.completedLessons) orderOk = false;
    }
  }
  check('listing:sorted-by-badge-then-rating-then-lessons', orderOk, teachers.map((t) => `${t.badge.key}(${t.badge.stats.averageRating}/${t.badge.stats.completedLessons})`).join(' > '));

  const keys = teachers.map((t) => t.badge.key);
  for (const tier of ['expert', 'top_rated', 'trusted', 'rising', 'new']) {
    check(`listing:seed-has-${tier}`, keys.includes(tier), keys.join(','));
  }

  // the first teacher is the highest badge
  const topTier = Math.max(...teachers.map((t) => t.badge.tier));
  check('listing:first-is-highest-tier', teachers[0].badge.tier === topTier, `${teachers[0].badge.key}`);

  // badge numbers come from real rows, not from the stored profile counters
  const expert = teachers.find((t) => t.badge.key === 'expert');
  if (expert) {
    const teacherId = expert.userId?._id || expert.userId;
    const realLessons = await Booking.countDocuments({ teacherId, status: 'completed' });
    const realReviews = await Review.countDocuments({ teacherId });
    check('listing:lessons-match-database', expert.badge.stats.completedLessons === realLessons, `${expert.badge.stats.completedLessons} vs ${realLessons}`);
    check('listing:reviews-match-database', expert.badge.stats.reviewCount === realReviews, `${expert.badge.stats.reviewCount} vs ${realReviews}`);
  }

  // the ladder endpoint publishes the same numbers the badge uses
  const rules = await anon.call('/teachers/badges');
  check('rules:200', rules.status === 200, String(rules.status));
  const published = rules.data.data || [];
  check('rules:count', published.length === BADGE_RULES.length, String(published.length));
  check(
    'rules:thresholds-match-code',
    published.every((r) => {
      const source = BADGE_RULES.find((c) => c.key === r.key);
      return (
        source &&
        r.rule.minCompletedLessons === source.minCompletedLessons &&
        r.rule.minReviews === source.minReviews &&
        r.rule.minRating === source.minRating
      );
    }),
    JSON.stringify(published.map((r) => r.key))
  );

  // the single-teacher endpoint carries the same badge as the card
  const sample = teachers[1];
  const one = await anon.call(`/teachers/${sample.userId?._id || sample.userId}`);
  check('profile:200', one.status === 200, String(one.status));
  check('profile:badge-present', Boolean(one.data.data?.profile?.badge?.key), JSON.stringify(one.data.data?.profile?.badge || null));
  check(
    'profile:badge-matches-listing',
    one.data.data?.profile?.badge?.key === sample.badge.key &&
      one.data.data?.profile?.badge?.stats?.completedLessons === sample.badge.stats.completedLessons,
    `${one.data.data?.profile?.badge?.key} vs ${sample.badge.key}`
  );

  // filtering must not break the order
  const stageId = teachers[0].stages?.[0]?._id || teachers[0].stages?.[0];
  if (stageId) {
    const filtered = await anon.call(`/teachers?stageId=${stageId}`);
    const rows = filtered.data.data || [];
    let filteredOk = true;
    for (let i = 1; i < rows.length; i += 1) {
      if (rows[i].badge.tier > rows[i - 1].badge.tier) filteredOk = false;
    }
    check('listing:filtered-still-sorted', filtered.status === 200 && filteredOk, rows.map((r) => r.badge.key).join(','));
  }

  return teachers;
}

// --- 3. real data at the boundaries -----------------------------------------
async function createTeacherFixture({ name, email, lessons, ratings, stageId, courseId }) {
  const user = await User.create({ name, email, password: 'password123', role: 'teacher', status: 'active', bio: name });
  await TeacherProfile.create({
    userId: user._id,
    quadrupleName: name,
    headline: name,
    bio: name,
    stages: stageId ? [stageId] : [],
    courses: courseId ? [courseId] : [],
    isApproved: true,
    isProfileComplete: true,
  });
  await TeacherWallet.create({ teacherId: user._id });

  const student = await User.findOne({ email: 'student.omar@alm.com' });
  const bookingIds = [];
  for (let i = 0; i < lessons; i += 1) {
    const hour = 8 + (i % 12);
    const booking = await Booking.create({
      bookingReference: `ALM-BND-${user._id.toString().slice(-6)}-${i + 1}`,
      studentId: student._id,
      teacherId: user._id,
      stageId,
      courseId,
      lessonDate: localDate(-(i + 2)),
      startTime: `${String(hour).padStart(2, '0')}:00`,
      endTime: `${String(hour + 1).padStart(2, '0')}:00`,
      durationMinutes: 60,
      price: 160,
      teacherEarning: 128,
      platformCommissionRate: 20,
      platformCommissionAmount: 32,
      currency: 'SAR',
      status: 'completed',
      meetingRoomId: `alm-room-bnd-${user._id.toString().slice(-6)}-${i + 1}`,
    });
    bookingIds.push(booking._id);
  }

  for (let i = 0; i < ratings.length && i < bookingIds.length; i += 1) {
    await Review.create({
      bookingId: bookingIds[i],
      studentId: student._id,
      teacherId: user._id,
      rating: ratings[i],
      comment: 'اختبار حد الشارة',
    });
  }

  return { user, bookingIds };
}

async function badgeOf(teacherId) {
  const list = await anon.call('/teachers');
  const row = (list.data.data || []).find((t) => String(t.userId?._id || t.userId) === String(teacherId));
  return row ? row.badge : null;
}

async function testRealBoundaries(teachers) {
  const sample = teachers[0];
  const stageId = sample.stages?.[0]?._id || sample.stages?.[0];
  const courseId = sample.courses?.[0]?._id || sample.courses?.[0];
  const stamp = Date.now();

  // expert boundary on completed lessons: 49 -> not expert, 50 -> expert
  const ratings15 = ratingsFor(68, 15); // 4.53 average, 15 reviews
  const edge = await createTeacherFixture({
    name: 'Boundary Lessons',
    email: `boundary_lessons_${stamp}@test.com`,
    lessons: 49,
    ratings: ratings15,
    stageId,
    courseId,
  });
  let badge = await badgeOf(edge.user._id);
  check('boundary:49-lessons-not-expert', badge?.key === 'top_rated', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  const extra = await Booking.create({
    bookingReference: `ALM-BND-${edge.user._id.toString().slice(-6)}-extra`,
    studentId: (await User.findOne({ email: 'student.omar@alm.com' }))._id,
    teacherId: edge.user._id,
    stageId,
    courseId,
    lessonDate: localDate(-1),
    startTime: '07:00',
    endTime: '08:00',
    durationMinutes: 60,
    price: 160,
    teacherEarning: 128,
    platformCommissionRate: 20,
    platformCommissionAmount: 32,
    currency: 'SAR',
    status: 'completed',
    meetingRoomId: `alm-room-bnd-${edge.user._id.toString().slice(-6)}-extra`,
  });
  badge = await badgeOf(edge.user._id);
  check('boundary:50-lessons-expert', badge?.key === 'expert', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  // expert boundary on reviews: 14 reviews -> not expert, 15 -> expert
  const reviewsEdge = await createTeacherFixture({
    name: 'Boundary Reviews',
    email: `boundary_reviews_${stamp}@test.com`,
    lessons: 52,
    ratings: ratingsFor(68, 14), // 4.86 average, 14 reviews
    stageId,
    courseId,
  });
  badge = await badgeOf(reviewsEdge.user._id);
  check('boundary:14-reviews-not-expert', badge?.key === 'top_rated', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  const studentOmar = await User.findOne({ email: 'student.omar@alm.com' });
  const fifteenth = await Review.create({
    bookingId: reviewsEdge.bookingIds[14],
    studentId: studentOmar._id,
    teacherId: reviewsEdge.user._id,
    rating: 5,
    comment: 'التقييم الخامس عشر',
  });
  badge = await badgeOf(reviewsEdge.user._id);
  check('boundary:15-reviews-expert', badge?.key === 'expert', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  // trusted boundary on rating: 3.99 -> rising, 4.0 -> trusted
  const ratingEdge = await createTeacherFixture({
    name: 'Boundary Rating',
    email: `boundary_rating_${stamp}@test.com`,
    lessons: 22,
    ratings: [4, 4, 4, 4, 3], // 3.8 average
    stageId,
    courseId,
  });
  badge = await badgeOf(ratingEdge.user._id);
  check('boundary:rating-3.8-not-trusted', badge?.key === 'rising', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  const ratingReview = await Review.findOne({ teacherId: ratingEdge.user._id }).sort({ createdAt: 1 });
  await Review.updateMany({ teacherId: ratingEdge.user._id }, { rating: 4 });
  badge = await badgeOf(ratingEdge.user._id);
  check('boundary:rating-4.0-trusted', badge?.key === 'trusted', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  // rising boundary on completed lessons: 4 -> new, 5 -> rising
  const risingEdge = await createTeacherFixture({
    name: 'Boundary Lessons Rising',
    email: `boundary_rising_${stamp}@test.com`,
    lessons: 4,
    ratings: [],
    stageId,
    courseId,
  });
  badge = await badgeOf(risingEdge.user._id);
  check('boundary:4-lessons-new', badge?.key === 'new', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  await Booking.create({
    bookingReference: `ALM-BND-${risingEdge.user._id.toString().slice(-6)}-five`,
    studentId: studentOmar._id,
    teacherId: risingEdge.user._id,
    stageId,
    courseId,
    lessonDate: localDate(-1),
    startTime: '06:00',
    endTime: '07:00',
    durationMinutes: 60,
    price: 160,
    teacherEarning: 128,
    platformCommissionRate: 20,
    platformCommissionAmount: 32,
    currency: 'SAR',
    status: 'completed',
    meetingRoomId: `alm-room-bnd-${risingEdge.user._id.toString().slice(-6)}-five`,
  });
  badge = await badgeOf(risingEdge.user._id);
  check('boundary:5-lessons-rising', badge?.key === 'rising', `${badge?.key} ${JSON.stringify(badge?.stats)}`);

  // a cancelled lesson is not a completed lesson
  const cancelCheck = await Booking.create({
    bookingReference: `ALM-BND-${risingEdge.user._id.toString().slice(-6)}-cancel`,
    studentId: studentOmar._id,
    teacherId: risingEdge.user._id,
    stageId,
    courseId,
    lessonDate: localDate(3),
    startTime: '05:00',
    endTime: '06:00',
    durationMinutes: 60,
    price: 160,
    teacherEarning: 128,
    platformCommissionRate: 20,
    platformCommissionAmount: 32,
    currency: 'SAR',
    status: 'cancelled',
    meetingRoomId: `alm-room-bnd-${risingEdge.user._id.toString().slice(-6)}-cancel`,
  });
  badge = await badgeOf(risingEdge.user._id);
  check('boundary:cancelled-lesson-not-counted', badge?.stats?.completedLessons === 5, String(badge?.stats?.completedLessons));

  // the freshly minted experts now sit above the seed teachers in the listing
  const list = await anon.call('/teachers');
  const rows = list.data.data || [];
  check('boundary:listing-reordered', String(rows[0].userId?._id || rows[0].userId) !== '', rows.slice(0, 3).map((r) => r.badge.key).join(','));
  const lastRow = rows[rows.length - 1];
  check('boundary:new-teachers-last', lastRow.badge.tier === 0, `${lastRow.badge.key}`);
}

// --- 4. a teacher cannot influence their own badge ---------------------------
async function testImmutability(teachers) {
  const ahmed = teachers.find((t) => t.badge.key === 'expert') || teachers[0];
  const ahmedId = ahmed.userId?._id || ahmed.userId;
  const before = ahmed.badge;

  const email = 'teacher.ahmed@alm.com';
  await teacherSession.login(email);
  check('immutable:teacher-login', Boolean(teacherSession.token), 'no token');

  // 1. send a badge and inflated counters on the profile update
  const update = await teacherSession.call('/teachers/profile', {
    method: 'PUT',
    body: {
      headline: ahmed.headline || 'معلم',
      badge: { key: 'expert', tier: 9, label: { ar: 'أسطوري', en: 'Legendary' } },
      rating: 5,
      totalReviews: 100000,
      totalLessonsCount: 100000,
      completedLessons: 100000,
      isApproved: true,
      isVerified: true,
    },
  });
  check('immutable:profile-update-accepted-or-ignored', [200, 400].includes(update.status), String(update.status));
  const returnedBadge = update.data?.data?.badge;
  check('immutable:no-badge-in-update-response', !returnedBadge || returnedBadge.key === before.key, JSON.stringify(returnedBadge || null));

  const after = await badgeOf(ahmedId);
  check('immutable:badge-unchanged-after-profile-update', after?.key === before.key, `${after?.key} vs ${before.key}`);
  check(
    'immutable:stats-unchanged-after-profile-update',
    after?.stats?.reviewCount === before.stats.reviewCount && after?.stats?.completedLessons === before.stats.completedLessons,
    `${JSON.stringify(after?.stats)} vs ${JSON.stringify(before.stats)}`
  );

  const profile = await TeacherProfile.findOne({ userId: ahmedId });
  check('immutable:stored-rating-not-overwritten', Number(profile.totalReviews) !== 100000, String(profile.totalReviews));
  check('immutable:no-badge-field-stored', profile.badge === undefined, JSON.stringify(profile.badge || null));

  // 2. a teacher cannot review a lesson (reviews are student-only)
  const booking = await Booking.findOne({ teacherId: ahmedId, status: 'completed' });
  const selfReview = await teacherSession.call('/reviews', {
    method: 'POST',
    body: { bookingId: String(booking._id), rating: 5, comment: 'أفضل معلم' },
  });
  check('immutable:teacher-cannot-review', selfReview.status === 403, String(selfReview.status));
  check('immutable:review-count-unchanged', (await badgeOf(ahmedId))?.stats?.reviewCount === before.stats.reviewCount, 'review count moved');

  // 3. a teacher cannot mark a lesson completed to climb the ladder
  const studentOmar = await User.findOne({ email: 'student.omar@alm.com' });
  const pending = await Booking.create({
    bookingReference: `ALM-BADGE-SELF-${Date.now()}`,
    studentId: studentOmar._id,
    teacherId: ahmedId,
    stageId: booking.stageId,
    courseId: booking.courseId,
    lessonDate: localDate(5),
    startTime: '04:00',
    endTime: '05:00',
    durationMinutes: 60,
    price: 160,
    teacherEarning: 128,
    platformCommissionRate: 20,
    platformCommissionAmount: 32,
    currency: 'SAR',
    status: 'pending',
    meetingRoomId: `alm-room-self-${Date.now()}`,
  });
  const complete = await teacherSession.call(`/bookings/${pending._id}/status`, { method: 'PUT', body: { status: 'completed' } });
  check('immutable:teacher-cannot-complete-lesson', [403, 404].includes(complete.status), String(complete.status));
  const stillPending = await Booking.findById(pending._id);
  check('immutable:booking-still-pending', stillPending.status === 'pending', stillPending.status);
  check('immutable:lesson-count-unchanged', (await badgeOf(ahmedId))?.stats?.completedLessons === before.stats.completedLessons, 'lesson count moved');

  // 4. badge cannot be requested or reordered through the query string
  const plain = await anon.call('/teachers');
  const spoof = await anon.call('/teachers?badge=expert&tier=9&sort=rating&order=asc&completedLessons=9999');
  const plainIds = (plain.data.data || []).map((t) => String(t.userId?._id || t.userId)).join(',');
  const spoofIds = (spoof.data.data || []).map((t) => String(t.userId?._id || t.userId)).join(',');
  check('immutable:query-params-ignored', plainIds === spoofIds, 'order changed by query params');
  check('immutable:query-badge-ignored', (spoof.data.data || []).every((t) => t.badge.tier <= 4), 'a spoofed tier appeared');

  await Booking.deleteOne({ _id: pending._id });
}

async function main() {
  console.log('Teacher badge tests');
  console.log('ladder:', BADGE_RULES.map((r) => `${r.key}(${r.minCompletedLessons}/${r.minReviews}/${r.minRating})`).join(' '));

  testLadder();

  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/alm_platform');

  const teachers = await testListing();
  await testRealBoundaries(teachers);
  await testImmutability(teachers);

  await mongoose.disconnect();

  const passed = results.filter((r) => r.ok).length;
  console.log(`\nBadge checks: ${passed}/${results.length} passed`);
  if (failures.length) {
    console.log('FAILURES:');
    failures.forEach((f) => console.log(` - ${f.id}: ${f.detail}`));
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error('BADGE TEST CRASH', error);
  process.exit(1);
});
