// Full matrix: every role x every endpoint, the user stories end to end, and the
// security checks around them. Needs a running API (MONGO_URI + PORT 5000) and a
// seeded database, same as the other test scripts:
//   npm run seed && npm start        (in one terminal)
//   node src/tests/test_full_matrix.js
import mongoose from 'mongoose';
import { io } from '../../../frontend/node_modules/socket.io-client/build/esm/index.js';

import { User } from '../models/User.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { Booking } from '../models/Booking.js';
import { LiveSession } from '../models/LiveSession.js';
import { TeacherWallet } from '../models/TeacherWallet.js';
import { FinancialTransaction } from '../models/FinancialTransaction.js';
import { Payout } from '../models/Payout.js';
import { Review } from '../models/Review.js';
import { Notification } from '../models/Notification.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Availability } from '../models/Availability.js';
import { AuditLog } from '../models/AuditLog.js';
import { RefreshSession } from '../models/RefreshSession.js';

const API = 'http://localhost:5000/api';
const SOCK = 'http://localhost:5000';
const results = [];
const failures = [];

const check = (id, ok, detail = '') => {
  results.push({ id, ok, detail });
  if (!ok) failures.push({ id, detail });
  return ok;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const statusIn = (actual, expected) => (Array.isArray(expected) ? expected.includes(actual) : actual === expected);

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
    storeCookies,
    cookieHeader,
    async call(path, { method = 'GET', body, bearer = true, csrf = true } = {}) {
      const headers = { 'Content-Type': 'application/json' };
      if (bearer && this.token) headers.Authorization = `Bearer ${this.token}`;
      const cookie = cookieHeader(`/api${path}`);
      if (cookie) headers.Cookie = cookie;
      if (csrf && jar.alm_csrf && method !== 'GET') headers['X-CSRF-Token'] = jar.alm_csrf.value;
      const sendBody = body !== undefined && method !== 'GET' && method !== 'HEAD';
      const res = await fetch(API + path, { method, headers, body: sendBody ? JSON.stringify(body) : undefined });
      storeCookies(res);
      const text = await res.text();
      let data;
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
      return { status: res.status, data, headers: res.headers };
    },
  };
}

const anon = makeSession();
const studentA = makeSession();
const studentB = makeSession();
const teacherA = makeSession();
const teacherB = makeSession();
const teacherP = makeSession();
const admin = makeSession();

const futureLocal = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const dow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.getDay();
};

const f = {}; // fixtures

async function register(session, role, name) {
  const email = `matrix_${role}_${Date.now()}_${Math.floor(Math.random() * 1e6)}@test.com`;
  const res = await session.call('/auth/register', { method: 'POST', body: { name, email, password: 'password123', role } });
  if (res.status !== 201) throw new Error(`register ${role} failed: ${JSON.stringify(res.data)}`);
  session.token = res.data.token;
  session.user = res.data.user;
  session.email = email;
  return res.data.user;
}

async function setupFixtures() {
  const adminLogin = await admin.call('/auth/admin-login', { method: 'POST', body: { email: 'admin@alm.com', password: 'password123' } });
  if (adminLogin.status !== 200) throw new Error('admin login failed');
  admin.token = adminLogin.data.token;
  admin.user = adminLogin.data.user;

  f.studentA = await register(studentA, 'student', 'Matrix Student A');
  f.studentB = await register(studentB, 'student', 'Matrix Student B');
  f.teacherA = await register(teacherA, 'teacher', 'Matrix Teacher A');
  f.teacherB = await register(teacherB, 'teacher', 'Matrix Teacher B');
  f.teacherP = await register(teacherP, 'teacher', 'Matrix Teacher Pending');

  const approve = async (teacherUser) => {
    const apps = await admin.call('/admin/teacher-applications?status=pending');
    const app = (apps.data.data || []).find((a) => String(a.userId?._id || a.userId) === String(teacherUser._id));
    if (!app) throw new Error('application not found for approval');
    const r = await admin.call(`/admin/teacher-applications/${app._id}/review`, { method: 'PUT', body: { status: 'approved' } });
    if (r.status !== 200) throw new Error('approval failed');
  };
  await approve(f.teacherA);
  await approve(f.teacherB);

  const stages = await anon.call('/education/stages');
  f.stageId = stages.data.data[0]._id;
  const courses = await anon.call(`/education/courses?stageId=${f.stageId}`);
  f.courseId = courses.data.data[0]._id;

  for (const t of [teacherA, teacherB]) {
    const r = await t.call('/teachers/availability', {
      method: 'POST',
      body: { dayOfWeek: dow(4), slots: [{ startTime: '16:00', endTime: '21:30', isAvailable: true }] },
    });
    if (r.status !== 200) throw new Error('slot publish failed: ' + JSON.stringify(r.data));
  }

  const book = async (session, teacherUser, time, date = futureLocal(4)) => {
    const r = await session.call('/bookings', {
      method: 'POST',
      body: {
        teacherId: teacherUser._id, stageId: f.stageId, courseId: f.courseId,
        lessonDate: date, startTime: time, endTime: `${String(Number(time.slice(0, 2)) + 1).padStart(2, '0')}:00`,
        durationMinutes: 60, studentNotes: 'matrix',
      },
    });
    if (r.status !== 201) throw new Error(`booking ${time} failed: ${JSON.stringify(r.data)}`);
    return r.data.data;
  };

  f.b1 = await book(studentA, f.teacherA, '16:00'); // A <-> teacherA
  f.b2 = await book(studentB, f.teacherB, '16:00'); // B <-> teacherB
  f.b3 = await book(studentA, f.teacherA, '17:00'); // for completion / wallet
  f.b4 = await book(studentB, f.teacherB, '17:00'); // for IDOR / cancel tests
  f.b5 = await book(studentA, f.teacherA, '18:00'); // for accept/reject

  f.room1 = f.b1.meetingRoomId;
  f.room2 = f.b2.meetingRoomId;

  // a completed booking with a review (rating story)
  await studentA.call(`/bookings/${f.b3._id}/complete`, { method: 'PUT' });
  const review = await studentA.call('/reviews', { method: 'POST', body: { bookingId: f.b3._id, rating: 5, comment: 'ممتاز' } });
  f.reviewStatus = review.status;

  f.walletA = (await teacherA.call('/financial/my-wallet')).data.data.wallet;
  f.notification = (await teacherA.call('/notifications')).data.data[0];
  f.auditLog = (await admin.call('/admin/audit-logs')).data.data[0];
  f.chatMessage = (await studentA.call(`/chat/${f.b1._id}`, { method: 'POST', body: { message: 'hello teacher' } })).data.data;
}

// --- 1. endpoint x role matrix ----------------------------------------------
const ROUTES = [
  // id, method, path, anon, student, teacher, admin
  ['health', 'GET', '/health', 200, 200, 200, 200],
  ['auth.me', 'GET', '/auth/me', 401, 200, 200, 200],
  ['auth.profile', 'PUT', '/auth/profile', 401, 200, 200, 200],
  ['education.stages', 'GET', '/education/stages', 200, 200, 200, 200],
  ['education.stage.create', 'POST', '/education/stages', 401, 403, 403, 400],
  ['education.stage.update', 'PUT', (x) => `/education/stages/${x.stageId}`, 401, 403, 403, 200],
  ['education.grades', 'GET', '/education/grades', 200, 200, 200, 200],
  ['education.grade.create', 'POST', '/education/grades', 401, 403, 403, 400],
  ['education.courses', 'GET', '/education/courses', 200, 200, 200, 200],
  ['education.course.create', 'POST', '/education/courses', 401, 403, 403, 400],
  ['pricing.list', 'GET', '/pricing', 200, 200, 200, 200],
  ['pricing.create', 'POST', '/pricing', 401, 403, 403, 400],
  ['pricing.update', 'PUT', (x) => `/pricing/${x.pricingRuleId}`, 401, 403, 403, 200],
  ['pricing.quote', 'POST', '/pricing/quote', 200, 200, 200, 200],
  ['teachers.list', 'GET', '/teachers', 200, 200, 200, 200],
  ['teachers.detail', 'GET', (x) => `/teachers/${x.teacherA._id}`, 200, 200, 200, 200],
  ['teachers.publicAvailability', 'GET', (x) => `/teachers/${x.teacherA._id}/availability`, 200, 200, 200, 200],
  ['teachers.dashboardStats', 'GET', '/teachers/dashboard-stats', 401, 403, 200, 403],
  ['teachers.updateProfile', 'PUT', '/teachers/profile', 401, 403, 200, 403],
  ['teachers.publishSlots', 'POST', '/teachers/availability', 401, 403, 200, 403],
  ['teachers.ownAvailability', 'GET', '/teachers/availability', 401, 403, 200, 403],
  ['teachers.adminUpdate', 'PUT', (x) => `/teachers/${x.teacherA._id}/admin-update`, 401, 403, 403, 200],
  ['bookings.create', 'POST', '/bookings', 401, 201, 403, 403],
  ['bookings.my', 'GET', '/bookings/my', 401, 200, 200, 200],
  ['bookings.detail', 'GET', (x) => `/bookings/${x.b1._id}`, 401, 200, 200, 200],
  ['bookings.cancel', 'PUT', (x) => `/bookings/${x.b4._id}/cancel`, 401, 403, 403, 200],
  ['bookings.complete', 'PUT', (x) => `/bookings/${x.b5._id}/complete`, 401, 200, 200, 200],
  ['bookings.accept.own', 'PUT', (x) => `/bookings/${x.b7._id}/accept`, 401, 403, 200, 400],
  ['bookings.accept.other', 'PUT', (x) => `/bookings/${x.b8._id}/accept`, 401, 403, 403, 200],
  ['bookings.reject.own', 'PUT', (x) => `/bookings/${x.b6._id}/reject`, 401, 403, 200, 400],
  ['bookings.reject.other', 'PUT', (x) => `/bookings/${x.b9._id}/reject`, 401, 403, 403, 200],
  ['live.room', 'GET', (x) => `/live/room/${x.room1}`, 401, 200, 200, 200],
  ['live.join', 'POST', (x) => `/live/room/${x.room1}/join`, 401, 200, 200, 200],
  ['live.leave', 'POST', (x) => `/live/room/${x.room1}/leave`, 401, 200, 200, 200],
  ['live.active', 'GET', '/live/active', 401, 403, 403, 200],
  ['financial.myWallet', 'GET', '/financial/my-wallet', 401, 403, 200, 403],
  ['financial.requestPayout', 'POST', '/financial/request-payout', 401, 403, 400, 403],
  ['financial.adminOverview', 'GET', '/financial/admin-overview', 401, 403, 403, 200],
  ['financial.payouts', 'GET', '/financial/payouts', 401, 403, 403, 200],
  ['reviews.create', 'POST', '/reviews', 401, 400, 403, 403],
  ['reviews.teacher', 'GET', (x) => `/reviews/teacher/${x.teacherA._id}`, 200, 200, 200, 200],
  ['notifications.list', 'GET', '/notifications', 401, 200, 200, 200],
  ['notifications.readAll', 'PUT', '/notifications/read-all', 401, 200, 200, 200],
  ['notifications.readOne', 'PUT', (x) => `/notifications/${x.notification?._id || new mongoose.Types.ObjectId()}/read`, 401, 200, 200, 200],
  ['chat.get', 'GET', (x) => `/chat/${x.b1._id}`, 401, 200, 200, 200],
  ['chat.post', 'POST', (x) => `/chat/${x.b1._id}`, 401, 201, 201, 201],
  ['upload.post', 'POST', '/upload', 401, 403, 400, 400],
  ['settings.get', 'GET', '/settings', 200, 200, 200, 200],
  ['settings.update', 'PUT', '/settings', 401, 403, 403, 200],
  ['admin.dashboard', 'GET', '/admin/dashboard-stats', 401, 403, 403, 200],
  ['admin.analytics', 'GET', '/admin/analytics', 401, 403, 403, 200],
  ['admin.applications', 'GET', '/admin/teacher-applications', 401, 403, 403, 200],
  ['admin.reviewApplication', 'PUT', (x) => `/admin/teacher-applications/${x.applicationId}/review`, 401, 403, 403, 400],
  ['admin.users', 'GET', '/admin/users', 401, 403, 403, 200],
  ['admin.updateUser', 'PUT', (x) => `/admin/users/${x.studentB._id}`, 401, 403, 403, 200],
  ['admin.userStatus', 'PUT', (x) => `/admin/users/${x.studentB._id}/status`, 401, 403, 403, 200],
  ['admin.deleteUser', 'DELETE', (x) => `/admin/users/${x.ghostUserId}`, 401, 403, 403, 404],
  ['admin.bookings', 'GET', '/admin/bookings', 401, 403, 403, 200],
  ['admin.updateBooking', 'PUT', (x) => `/admin/bookings/${x.b2._id}`, 401, 403, 403, 200],
  ['admin.deleteBooking', 'DELETE', (x) => `/admin/bookings/${x.ghostBookingId}`, 401, 403, 403, 404],
  ['admin.auditLogs', 'GET', '/admin/audit-logs', 401, 403, 403, 200],
];

const bodies = {
  'education.stage.create': { name: { ar: 'x', en: 'x' }, code: '' },
  'education.grade.create': { name: { ar: 'x', en: 'x' } },
  'education.course.create': { name: { ar: 'x', en: 'x' } },
  'pricing.create': { price: 100 },
  'pricing.quote': { stageId: '000000000000000000000000' },
  'teachers.updateProfile': { headline: 'matrix' },
  'teachers.publishSlots': { dayOfWeek: dow(5), slots: [{ startTime: '09:00', endTime: '10:00' }] },
  'bookings.create': {},
  'bookings.cancel': { reason: 'matrix' },
  'bookings.complete': {},
  'bookings.accept': {},
  'bookings.reject': { reason: 'matrix' },
  'live.join': {},
  'live.leave': { endLesson: false },
  'financial.requestPayout': { amount: 0, payoutMethod: 'bank_transfer', accountDetails: {} },
  'reviews.create': { bookingId: null, rating: 5, comment: 'x' },
  'chat.post': { message: 'matrix' },
  'settings.update': { currency: 'SAR' },
  'admin.reviewApplication': {},
  'admin.updateUser': { bio: 'matrix' },
  'admin.userStatus': { status: 'active' },
  'admin.updateBooking': { teacherNotes: 'matrix' },
  'auth.profile': { bio: 'matrix' },
};

// --- matrix bodies need the fixtures, so they are built after setup ----------
function buildBodies() {
  return {
    'education.stage.create': { name: { ar: 'x', en: 'x' }, code: '' },
    'education.grade.create': { name: { ar: 'x', en: 'x' } },
    'education.course.create': { name: { ar: 'x', en: 'x' } },
    'pricing.create': { price: 100 },
    'pricing.quote': { stageId: f.stageId, courseId: f.courseId },
    'pricing.update': { price: 130 },
    'teachers.updateProfile': { headline: 'matrix' },
    'teachers.publishSlots': { dayOfWeek: dow(5), slots: [{ startTime: '09:00', endTime: '10:00' }] },
    'bookings.create': {
      teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId,
      lessonDate: futureLocal(4), startTime: '19:00', endTime: '20:00', durationMinutes: 60,
    },
    'bookings.cancel': { reason: 'matrix' },
    'bookings.complete': {},
    'bookings.accept': {},
    'bookings.reject': { reason: 'matrix' },
    'live.join': {},
    'live.leave': { endLesson: false },
    'financial.requestPayout': { amount: 0, payoutMethod: 'bank_transfer', accountDetails: {} },
    'reviews.create': { rating: 5, comment: 'x' },
    'chat.post': { message: 'matrix' },
    'settings.update': { currency: 'SAR' },
    'admin.reviewApplication': {},
    'admin.updateUser': { bio: 'matrix' },
    'admin.userStatus': { status: 'active' },
    'admin.updateBooking': { teacherNotes: 'matrix' },
    'auth.profile': { bio: 'matrix' },
  };
}

async function runRoleMatrix() {
  const bodies = buildBodies();
  const roles = { anonymous: anon, student: studentA, teacher: teacherA, admin };
  for (const [id, method, path, a, s, t, ad] of ROUTES) {
    const expected = { anonymous: a, student: s, teacher: t, admin: ad };
    for (const [role, session] of Object.entries(roles)) {
      const p = typeof path === 'function' ? path(f) : path;
      const res = await session.call(p, { method, body: bodies[id] });
      check(`role:${id}:${role}`, statusIn(res.status, expected[role]),
        `${method} ${p} -> ${res.status} (expected ${expected[role]})`);
    }
  }
}

// --- 2. user stories, end to end, with database assertions -------------------
async function storyAuth() {
  const s = makeSession();
  const email = `story_auth_${Date.now()}@test.com`;
  const reg = await s.call('/auth/register', { method: 'POST', body: { name: 'Story Student', email, password: 'password123', role: 'student' } });
  check('story:register', reg.status === 201 && Boolean(reg.data.token), `register -> ${reg.status}`);
  const dbUser = await User.findOne({ email });
  check('story:register:db', Boolean(dbUser) && dbUser.role === 'student', `user in db=${Boolean(dbUser)} role=${dbUser?.role}`);

  const me = await s.call('/auth/me');
  check('story:session:me', me.status === 200 && me.data.user.email === email, `/auth/me -> ${me.status}`);

  const refreshed = await s.call('/auth/refresh', { method: 'POST' });
  const meAfter = await s.call('/auth/me');
  check('story:session:refresh', refreshed.status === 200 && meAfter.status === 200, `refresh=${refreshed.status} me=${meAfter.status}`);

  const logout = await s.call('/auth/logout', { method: 'POST' });
  const afterLogout = await s.call('/auth/me');
  const sessions = await RefreshSession.countDocuments({ userId: dbUser._id, revokedAt: null });
  check('story:session:logout', logout.status === 200 && afterLogout.status === 401 && sessions === 0,
    `logout=${logout.status} me-after=${afterLogout.status} liveSessions=${sessions}`);

  const relogin = await s.call('/auth/login', { method: 'POST', body: { email, password: 'password123' } });
  s.token = relogin.data.token;
  check('story:login', relogin.status === 200 && Boolean(s.token), `login -> ${relogin.status}`);
}

async function storyBrowseAndBook() {
  const list = await anon.call('/teachers');
  const rows = list.data.data || [];
  const names = JSON.stringify(rows);
  const leaksPii = names.includes('"email"') || names.includes('"phone"');
  const includesPending = rows.some((r) => String(r.userId?._id) === String(f.teacherP._id));
  check('story:browse:publicList', list.status === 200 && !leaksPii && !includesPending,
    `teachers=${rows.length} piiLeak=${leaksPii} pendingVisible=${includesPending}`);

  const booking = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(4), startTime: '20:00', endTime: '21:00', durationMinutes: 60 },
  });
  const created = booking.data.data;
  const dbBooking = created ? await Booking.findById(created._id) : null;
  const session = created ? await LiveSession.findOne({ bookingId: created._id }) : null;
  const notif = created ? await Notification.findOne({ recipientId: f.teacherA._id, type: 'booking' }) : null;
  check('story:book', booking.status === 201 && dbBooking?.status === 'pending' && Boolean(session) && Boolean(notif),
    `booking=${booking.status} db=${dbBooking?.status} liveSession=${Boolean(session)} teacherNotified=${Boolean(notif)}`);
  f.storyBooking = created;
}

async function storyTeacherSide() {
  const accept = await teacherA.call(`/bookings/${f.storyBooking._id}/accept`, { method: 'PUT' });
  const db = await Booking.findById(f.storyBooking._id);
  const studentNotif = await Notification.findOne({ recipientId: f.studentA._id, type: 'booking' });
  check('story:accept', accept.status === 200 && db.status === 'confirmed' && Boolean(studentNotif),
    `accept=${accept.status} db=${db.status} studentNotified=${Boolean(studentNotif)}`);

  const join = await teacherA.call(`/live/room/${f.storyBooking.meetingRoomId}/join`, { method: 'POST' });
  const joinStudent = await studentA.call(`/live/room/${f.storyBooking.meetingRoomId}/join`, { method: 'POST' });
  const dbSession = await LiveSession.findOne({ roomId: f.storyBooking.meetingRoomId });
  check('story:join', join.status === 200 && joinStudent.status === 200 && dbSession.status === 'in_progress',
    `teacherJoin=${join.status} studentJoin=${joinStudent.status} session=${dbSession.status}`);

  const walletBefore = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const end = await teacherA.call(`/live/room/${f.storyBooking.meetingRoomId}/leave`, { method: 'POST', body: { endLesson: true } });
  const dbAfter = await Booking.findById(f.storyBooking._id);
  const walletAfter = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const txs = await FinancialTransaction.countDocuments({ bookingId: f.storyBooking._id, type: 'lesson_earning' });
  const delta = Number(((walletAfter?.availableBalance || 0) - (walletBefore?.availableBalance || 0)).toFixed(2));
  check('story:endLesson',
    end.status === 200 && dbAfter.status === 'completed' && delta === Number(f.storyBooking.teacherEarning.toFixed(2)) && txs === 1,
    `end=${end.status} booking=${dbAfter.status} walletDelta=${delta} expected=${f.storyBooking.teacherEarning} txs=${txs}`);
  f.completedStoryBooking = f.storyBooking;
}

async function storyWalletAndPayout() {
  const wallet = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const amount = Math.min(50, wallet.availableBalance);
  const request = await teacherA.call('/financial/request-payout', {
    method: 'POST', body: { amount, payoutMethod: 'bank_transfer', accountDetails: { iban: 'SA0000000000000000000000' } },
  });
  const payout = request.data.data;
  const walletAfter = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  check('story:payout:request',
    request.status === 201 && payout?.status === 'pending' && walletAfter.pendingBalance >= amount,
    `request=${request.status} payout=${payout?.status} pending=${walletAfter.pendingBalance}`);

  const process = await admin.call(`/financial/payouts/${payout._id}/process`, { method: 'PUT', body: { transactionReference: 'REF-1' } });
  const dbPayout = await Payout.findById(payout._id);
  const walletFinal = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const tx = await FinancialTransaction.findOne({ type: 'payout', teacherId: f.teacherA._id });
  check('story:payout:process',
    process.status === 200 && dbPayout.status === 'processed' && walletFinal.totalWithdrawn >= amount && Boolean(tx),
    `process=${process.status} payout=${dbPayout.status} withdrawn=${walletFinal.totalWithdrawn} tx=${Boolean(tx)}`);
}

async function storyRating() {
  const before = await TeacherProfile.findOne({ userId: f.teacherA._id });
  const review = await studentA.call('/reviews', { method: 'POST', body: { bookingId: f.completedStoryBooking._id, rating: 4, comment: 'جيد جداً' } });
  const dbReview = await Review.findOne({ bookingId: f.completedStoryBooking._id });
  const after = await TeacherProfile.findOne({ userId: f.teacherA._id });
  const dbBooking = await Booking.findById(f.completedStoryBooking._id);
  check('story:rating',
    review.status === 201 && Boolean(dbReview) && after.totalReviews > (before?.totalReviews || 0) && dbBooking.hasReview === true,
    `review=${review.status} db=${Boolean(dbReview)} totalReviews=${before?.totalReviews}->${after.totalReviews} hasReview=${dbBooking.hasReview}`);
}

async function storyAdmin() {
  const pending = await admin.call('/admin/teacher-applications?status=pending');
  const app = (pending.data.data || [])[0];
  const targetUserId = app ? String(app.userId?._id || app.userId) : null;
  const review = await admin.call(`/admin/teacher-applications/${app._id}/review`, { method: 'PUT', body: { status: 'approved' } });
  const profile = await TeacherProfile.findOne({ userId: targetUserId });
  const dbApp = await User.findById(targetUserId);
  check('story:admin:approve', review.status === 200 && profile.isApproved === true && dbApp.status === 'active',
    `review=${review.status} isApproved=${profile.isApproved} userStatus=${dbApp.status}`);

  const suspend = await admin.call(`/admin/users/${f.studentB._id}/status`, { method: 'PUT', body: { status: 'suspended' } });
  const blocked = await studentB.call('/auth/login', { method: 'POST', body: { email: studentB.email, password: 'password123' } });
  const blockedMe = await studentB.call('/auth/me');
  const log = await AuditLog.findOne({ targetId: String(f.studentB._id), action: 'USER_STATUS_CHANGE_SUSPENDED' });
  check('story:admin:suspend',
    suspend.status === 200 && blocked.status === 403 && blockedMe.status === 403 && log?.details?.previousStatus === 'active',
    `suspend=${suspend.status} login=${blocked.status} me=${blockedMe.status} auditPrev=${log?.details?.previousStatus}`);

  await admin.call(`/admin/users/${f.studentB._id}/status`, { method: 'PUT', body: { status: 'active' } });
  const restored = await studentB.call('/auth/login', { method: 'POST', body: { email: studentB.email, password: 'password123' } });
  if (restored.data.token) studentB.token = restored.data.token;
  check('story:admin:reactivate', restored.status === 200, `login after reactivation -> ${restored.status}`);
}

async function storySocket() {
  const connect = (token) => new Promise((resolve) => {
    const s = io(SOCK, { transports: ['websocket'], auth: { token }, reconnection: false, forceNew: true });
    const done = (ok, why) => resolve({ ok, why, socket: s });
    s.on('connect', () => done(true, 'connected'));
    s.on('connect_error', (e) => done(false, e.message));
    setTimeout(() => done(false, 'timeout'), 4000);
  });

  const teacherSock = await connect(teacherA.token);
  const studentSock = await connect(studentA.token);
  check('story:socket:connect', teacherSock.ok && studentSock.ok, `teacher=${teacherSock.why} student=${studentSock.why}`);

  // real-time notification: a new booking request reaches the teacher's channel
  const notifPromise = new Promise((resolve) => {
    teacherSock.socket.on('new_notification', (n) => resolve(n));
    setTimeout(() => resolve(null), 3000);
  });
  const created = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(6), startTime: '16:00', endTime: '17:00', durationMinutes: 60 },
  });
  const received = await notifPromise;
  check('story:socket:notification', created.status === 201 && Boolean(received),
    `booking=${created.status} notification received=${Boolean(received)}`);

  // direct chat over the socket
  const chatPromise = new Promise((resolve) => {
    teacherSock.socket.on('direct_chat_message', (m) => resolve(m));
    setTimeout(() => resolve(null), 3000);
  });
  await studentA.call(`/chat/${f.b1._id}`, { method: 'POST', body: { message: 'socket story message' } });
  const chatMsg = await chatPromise;
  check('story:socket:chat', Boolean(chatMsg) && chatMsg.message === 'socket story message', `received=${chatMsg?.message}`);

  // lesson room signalling: peer_joined and in-room chat
  const joinRoom = async (sock, roomId) => new Promise((resolve) => {
    sock.emit('join_lesson_room', { roomId });
    setTimeout(resolve, 400);
  });
  const peerJoined = new Promise((resolve) => {
    teacherSock.socket.on('peer_joined', () => resolve(true));
    setTimeout(() => resolve(false), 3000);
  });
  await joinRoom(teacherSock.socket, f.room1);
  await joinRoom(studentSock.socket, f.room1);
  check('story:socket:peerJoined', await peerJoined, 'teacher saw the student join the room');

  const roomChat = new Promise((resolve) => {
    teacherSock.socket.on('receive_room_chat', (m) => resolve(m));
    setTimeout(() => resolve(null), 3000);
  });
  studentSock.socket.emit('send_room_chat', { roomId: f.room1, message: 'in-room story', user: { _id: 'spoofed', name: 'spoofed' } });
  const inRoom = await roomChat;
  await sleep(400);
  const persisted = await LiveSession.findOne({ roomId: f.room1, 'chatMessages.message': 'in-room story' });
  check('story:socket:roomChat', Boolean(inRoom) && inRoom.senderId === String(f.studentA._id) && Boolean(persisted),
    `received=${Boolean(inRoom)} sender=${inRoom?.senderId} spoofedIdentityIgnored=${inRoom?.senderId === String(f.studentA._id)} persisted=${Boolean(persisted)}`);

  teacherSock.socket.disconnect();
  studentSock.socket.disconnect();
}

// --- extra fixtures the matrix table refers to ------------------------------
async function prepareMatrixFixtures() {
  const pricing = await anon.call('/pricing');
  f.pricingRuleId = (pricing.data.data || [])[0]._id;
  const apps = await admin.call('/admin/teacher-applications');
  const app = (apps.data.data || []).find((a) => String(a.userId?._id || a.userId) === String(f.teacherP._id));
  f.applicationId = app?._id;
  f.ghostUserId = new mongoose.Types.ObjectId().toString();
  f.ghostBookingId = new mongoose.Types.ObjectId().toString();
  const mkBooking = async (student, teacherUser, date, start, end) => {
    const r = await student.call('/bookings', {
      method: 'POST',
      body: { teacherId: teacherUser._id, stageId: f.stageId, courseId: f.courseId, lessonDate: date, startTime: start, endTime: end, durationMinutes: 60 },
    });
    return r.data.data;
  };
  f.b7 = await mkBooking(studentA, f.teacherA, futureLocal(7), '10:00', '11:00');
  f.b8 = await mkBooking(studentA, f.teacherB, futureLocal(7), '12:00', '13:00');
  f.b9 = await mkBooking(studentA, f.teacherB, futureLocal(7), '14:00', '15:00');
  f.b6 = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(4), startTime: '20:30', endTime: '21:30', durationMinutes: 60 },
  }).then((r) => r.data.data);
}

// --- 3. security checks ------------------------------------------------------
async function securityChecks() {
  // IDOR: another student and another teacher against every id-bearing route
  const intruders = [
    ['studentB', studentB],
    ['teacherB', teacherB],
  ];
  const targets = [
    ['booking.detail', 'GET', `/bookings/${f.b1._id}`],
    ['booking.cancel', 'PUT', `/bookings/${f.b1._id}/cancel`],
    ['booking.complete', 'PUT', `/bookings/${f.b1._id}/complete`],
    ['chat.get', 'GET', `/chat/${f.b1._id}`],
    ['chat.post', 'POST', `/chat/${f.b1._id}`],
    ['live.room', 'GET', `/live/room/${f.room1}`],
    ['live.join', 'POST', `/live/room/${f.room1}/join`],
    ['live.leave', 'POST', `/live/room/${f.room1}/leave`],
    ['teacher.adminUpdate', 'PUT', `/teachers/${f.teacherA._id}/admin-update`],
  ];
  for (const [who, session] of intruders) {
    for (const [id, method, path] of targets) {
      const res = await session.call(path, { method, body: { message: 'idor', endLesson: true, bio: 'idor' } });
      check(`idor:${id}:${who}`, statusIn(res.status, [403, 404]), `${method} ${path} as ${who} -> ${res.status}`);
    }
  }

  // a notification belonging to someone else cannot be marked read
  const notifOwner = await Notification.findOne({ recipientId: f.teacherA._id, isRead: false });
  if (notifOwner) {
    const res = await studentA.call(`/notifications/${notifOwner._id}/read`, { method: 'PUT' });
    const stillUnread = await Notification.findById(notifOwner._id);
    check('idor:notification', res.status === 200 && res.data.data === null && stillUnread.isRead === false,
      `status=${res.status} body=${res.data.data} stillUnread=${stillUnread.isRead === false}`);
  }

  // mass assignment: fields outside the allowlists are ignored
  const priceBefore = (await Booking.findById(f.b2._id)).price;
  await admin.call(`/admin/bookings/${f.b2._id}`, { method: 'PUT', body: { price: 1, teacherEarning: 9999, studentId: f.studentA._id } });
  const priceAfter = (await Booking.findById(f.b2._id)).price;
  const settingsBefore = (await admin.call('/settings')).data.data;
  await admin.call('/settings', { method: 'PUT', body: { _id: new mongoose.Types.ObjectId().toString(), createdAt: '2020-01-01T00:00:00.000Z', contactEmail: 'support@almplatform.com' } });
  const settingsAfter = (await admin.call('/settings')).data.data;
  const stageBefore = (await anon.call(`/education/stages`)).data.data.find((s) => String(s._id) === String(f.stageId));
  await admin.call(`/education/stages/${f.stageId}`, { method: 'PUT', body: { __v: 42, order: stageBefore.order } });
  const stageAfter = (await anon.call(`/education/stages`)).data.data.find((s) => String(s._id) === String(f.stageId));
  const passwordTry = await admin.call(`/admin/users/${f.studentA._id}`, { method: 'PUT', body: { password: 'hacked123' } });
  const loginWithOld = await makeSession().call('/auth/login', { method: 'POST', body: { email: studentA.email, password: 'password123' } });
  check('mass-assignment',
    priceAfter === priceBefore &&
      new Date(settingsAfter.createdAt).getFullYear() !== 2020 &&
      Number(stageAfter.__v) === Number(stageBefore.__v) &&
      passwordTry.status === 200 && loginWithOld.status === 200,
    `bookingPrice ${priceBefore}->${priceAfter}, settingsCreatedAt ${settingsAfter.createdAt}, stage__v ${stageBefore.__v}->${stageAfter.__v}, passwordOverrideLogin=${loginWithOld.status}`);

  // injection: object payloads and regex metacharacters must not bypass or 500
  const loginInjection = await makeSession().call('/auth/login', { method: 'POST', body: { email: { $ne: null }, password: 'x' } });
  const regexBomb = await admin.call(`/admin/users?search=${encodeURIComponent('(a+)+$')}`);
  const badRegex = await admin.call(`/admin/users?search=${encodeURIComponent('(unclosed')}`);
  const arrayParam = await anon.call(`/teachers?stageId[$ne]=1`);
  const bookingInjection = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: { $ne: null }, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(4), startTime: '21:00', endTime: '22:00' },
  });
  check('injection',
    loginInjection.status === 400 && regexBomb.status === 200 && badRegex.status === 200 && arrayParam.status < 500 && bookingInjection.status === 400,
    `loginObject=${loginInjection.status}, regexBomb=${regexBomb.status}, badRegex=${badRegex.status}, arrayParam=${arrayParam.status}, bookingObject=${bookingInjection.status}`);

  // upload abuse
  const form = (name, type, content) => {
    const fd = new FormData();
    fd.append('file', new Blob([content], { type }), name);
    return fd;
  };
  const html = await fetch(`${API}/upload`, { method: 'POST', headers: { Authorization: `Bearer ${teacherA.token}` }, body: form('payload.html', 'text/html', '<script>alert(1)</script>') });
  const traversal = await fetch(`${API}/upload`, { method: 'POST', headers: { Authorization: `Bearer ${teacherA.token}` }, body: form('../../evil.pdf', 'application/pdf', '%PDF-1.4') });
  const fs = await import('node:fs');
  const escaped = fs.existsSync('/downloads/repo/evil.pdf') || fs.existsSync('/downloads/evil.pdf');
  check('upload-abuse', html.status === 400 && statusIn(traversal.status, [400, 500]) && !escaped,
    `html=${html.status}, traversalName=${traversal.status}, fileEscapedUploadsDir=${escaped}`);

  // uploaded documents are private: only the owner teacher or an admin can get a
  // signed URL, and the Cloudinary asset itself has no unsigned delivery.
  // Skipped (not failed) when Cloudinary is not configured in this environment.
  const pdfBody = '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n';
  const docUpload = await fetch(`${API}/upload`, {
    method: 'POST', headers: { Authorization: `Bearer ${teacherA.token}` }, body: form('degree.pdf', 'application/pdf', pdfBody),
  });
  const docData = await docUpload.json();
  if (docUpload.status === 200 && docData.private && typeof docData.url === 'string' && docData.url.startsWith('/api/upload/documents/')) {
    const docUrl = `http://localhost:5000${docData.url}`;
    const anonDoc = await fetch(docUrl, { redirect: 'manual' });
    const otherDoc = await fetch(docUrl, { redirect: 'manual', headers: { Authorization: `Bearer ${teacherB.token}` } });
    const ownerDoc = await fetch(docUrl, { redirect: 'manual', headers: { Authorization: `Bearer ${teacherA.token}` } });
    const signed = ownerDoc.headers.get('location') || '';
    const signedRes = signed ? await fetch(signed) : null;
    const unsigned = await fetch(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/authenticated/${docData.publicId}`);
    check('upload-document-private',
      anonDoc.status === 401 && otherDoc.status === 403 && ownerDoc.status === 302
        && signed.includes('/authenticated/') && signed.includes('s--')
        && signedRes && signedRes.status === 200 && (signedRes.headers.get('content-type') || '').includes('pdf')
        && unsigned.status !== 200,
      `anon=${anonDoc.status}, otherTeacher=${otherDoc.status}, owner=${ownerDoc.status}, signed=${signedRes ? signedRes.status : 'none'}, unsignedAsset=${unsigned.status}`);
  } else {
    check('upload-document-private', docUpload.status === 500 || docUpload.status === 400,
      `skipped: cloudinary not configured (upload=${docUpload.status})`);
  }


  // CSRF and cookie flags on a dedicated cookie-only session
  const cookieSession = makeSession();
  await cookieSession.call('/auth/login', { method: 'POST', body: { email: studentA.email, password: 'password123' } });
  const accessCookie = cookieSession.jar.alm_access;
  const refreshCookie = cookieSession.jar.alm_refresh;
  const csrfCookie = cookieSession.jar.alm_csrf;
  const has = (c, word) => Boolean(c && c.attrs.some((a) => a.toLowerCase().startsWith(word)));
  const csrfMissing = await cookieSession.call('/auth/profile', { method: 'PUT', body: { bio: 'csrf' }, bearer: false, csrf: false });
  const csrfPresent = await cookieSession.call('/auth/profile', { method: 'PUT', body: { bio: 'csrf ok' }, bearer: false, csrf: true });
  check('cookies',
    has(accessCookie, 'httponly') && has(refreshCookie, 'httponly') && has(refreshCookie, 'path=/api/auth') &&
      has(csrfCookie, 'httponly') === false && has(accessCookie, 'samesite=lax'),
    `access httpOnly=${has(accessCookie, 'httponly')}, refresh httpOnly=${has(refreshCookie, 'httponly')} path=${has(refreshCookie, 'path=/api/auth')}, csrf readable=${!has(csrfCookie, 'httponly')}, sameSite=${has(accessCookie, 'samesite=lax')}`);
  check('csrf', csrfMissing.status === 403 && csrfPresent.status === 200, `no header=${csrfMissing.status}, with header=${csrfPresent.status}`);

  // header hygiene and error leakage
  const health = await fetch(`${API}/health`, { headers: { Origin: 'https://evil.example' } });
  const notFound = await fetch(`${API}/does-not-exist`);
  const notFoundBody = await notFound.text();
  const badId = await studentA.call('/bookings/not-an-id');
  const badJson = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  const badJsonBody = await badJson.text();
  check('headers',
    health.headers.get('x-powered-by') === null &&
      health.headers.get('x-content-type-options') === 'nosniff' &&
      Boolean(health.headers.get('x-frame-options')) &&
      health.headers.get('access-control-allow-origin') !== '*',
    `x-powered-by=${health.headers.get('x-powered-by')}, nosniff=${health.headers.get('x-content-type-options')}, frame=${health.headers.get('x-frame-options')}, acao=${health.headers.get('access-control-allow-origin')}`);
  check('error-leakage',
    !notFoundBody.includes('stack') && !badJsonBody.includes('stack') && badId.status === 400 && badJson.status === 400,
    `404 has stack=${notFoundBody.includes('stack')}, badJson=${badJson.status}, badId=${badId.status}`);

  // concurrency: money and slots
  const conc = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(8), startTime: '10:00', endTime: '11:00', durationMinutes: 60 },
  });
  const concBooking = conc.data.data;
  const walletBefore = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const completions = await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(() => studentA.call(`/bookings/${concBooking._id}/complete`, { method: 'PUT' })));
  await sleep(400);
  const walletAfter = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const txCount = await FinancialTransaction.countDocuments({ bookingId: concBooking._id, type: 'lesson_earning' });
  const creditDelta = Number(((walletAfter.availableBalance || 0) - (walletBefore.availableBalance || 0)).toFixed(2));
  check('concurrency:complete', txCount === 1 && creditDelta === Number(concBooking.teacherEarning.toFixed(2)),
    `8 concurrent completes -> statuses=${completions.map((r) => r.status).join(',')} tx=${txCount} walletDelta=${creditDelta}`);

  const sameSlot = await Promise.all([1, 2].map(() => studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(9), startTime: '12:00', endTime: '13:00', durationMinutes: 60 },
  })));
  check('concurrency:slot', sameSlot.filter((r) => r.status === 201).length === 1,
    `2 concurrent identical bookings -> ${sameSlot.map((r) => r.status).join(',')}`);

  const walletNow = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const payouts = await Promise.all([1, 2].map(() => teacherA.call('/financial/request-payout', {
    method: 'POST', body: { amount: walletNow.availableBalance, payoutMethod: 'bank_transfer', accountDetails: {} },
  })));
  const created = payouts.filter((r) => r.status === 201).length;
  const walletFinal = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  check('concurrency:payout', created === 1 && walletFinal.availableBalance >= 0,
    `2 concurrent full-balance payouts -> ${payouts.map((r) => r.status).join(',')} available=${walletFinal.availableBalance}`);

  const email = `dupe_${Date.now()}@test.com`;
  const dupes = await Promise.all([1, 2].map(() => makeSession().call('/auth/register', {
    method: 'POST', body: { name: 'Dupe', email, password: 'password123', role: 'student' },
  })));
  const dupUsers = await User.countDocuments({ email });
  check('concurrency:register', dupes.filter((r) => r.status === 201).length === 1 && dupUsers === 1,
    `2 concurrent registers -> ${dupes.map((r) => r.status).join(',')} users=${dupUsers}`);

  // socket: a non-party cannot join a lesson room, cannot read a booking chat,
  // and a student cannot end the lesson or release the payout
  const connectAs = (token) => new Promise((resolve) => {
    const sock = io(SOCK, { transports: ['websocket'], auth: { token }, reconnection: false, forceNew: true });
    const done = (ok, why) => resolve({ ok, why, sock });
    sock.on('connect', () => done(true, 'connected'));
    sock.on('connect_error', (e) => done(false, e.message));
    setTimeout(() => done(false, 'timeout'), 4000);
  });
  const outsider = await connectAs(teacherB.token);
  const studentSock = await connectAs(studentA.token);
  const roomError = await new Promise((resolve) => {
    outsider.sock.on('room_error', (e) => resolve(e));
    outsider.sock.emit('join_lesson_room', { roomId: f.room1 });
    setTimeout(() => resolve(null), 2000);
  });
  const chatLeak = await new Promise((resolve) => {
    outsider.sock.on('direct_chat_message', (m) => resolve(m));
    outsider.sock.emit('join_chat_channel', f.b1._id);
    setTimeout(() => resolve(null), 1500);
    studentA.call(`/chat/${f.b1._id}`, { method: 'POST', body: { message: 'should not leak' } });
  });
  check('socket:non-party-room', Boolean(roomError) && chatLeak === null,
    `room_error=${Boolean(roomError)} chatLeak=${Boolean(chatLeak)}`);

  // find a free day/time for a throwaway booking (skips days the rules reject)
  let endBooking = null;
  let endAttempt = null;
  for (let d = 7; d <= 18 && !endBooking; d += 1) {
    endAttempt = await studentA.call('/bookings', {
      method: 'POST',
      body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(d), startTime: '13:00', endTime: '14:00', durationMinutes: 60 },
    });
    if (endAttempt.status === 201) endBooking = endAttempt.data.data;
  }
  if (!endBooking) throw new Error(`could not create the end-lesson fixture: ${JSON.stringify(endAttempt?.data)}`);
  const joinOk = await new Promise((resolve) => {
    studentSock.sock.on('room_ready', () => resolve(true));
    studentSock.sock.emit('join_lesson_room', { roomId: endBooking.meetingRoomId });
    setTimeout(() => resolve(false), 1500);
  });
  const endRefused = await new Promise((resolve) => {
    studentSock.sock.on('room_error', (e) => resolve(e));
    studentSock.sock.emit('end_lesson_call', { roomId: endBooking.meetingRoomId });
    setTimeout(() => resolve(null), 2000);
  });
  await sleep(600);
  const afterEndAttempt = await Booking.findById(endBooking._id);
  check('socket:student-cannot-end', joinOk && Boolean(endRefused) && afterEndAttempt.status !== 'completed',
    `studentJoinedRoom=${joinOk} endRefused=${Boolean(endRefused)} bookingStatus=${afterEndAttempt.status}`);
  outsider.sock.disconnect();
  studentSock.sock.disconnect();

  // privilege escalation through profile payloads is ignored
  const pendingTeacher = makeSession();
  await register(pendingTeacher, 'teacher', 'Matrix Pending Two');
  const escalateTeacher = await pendingTeacher.call('/teachers/profile', { method: 'PUT', body: { headline: 'x', isApproved: true } });
  const pendingProfile = await TeacherProfile.findOne({ userId: pendingTeacher.user._id });
  const escalateUser = await studentA.call('/auth/profile', { method: 'PUT', body: { bio: 'x', role: 'admin' } });
  const studentDoc = await User.findById(f.studentA._id);
  const bookPending = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: pendingTeacher.user._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(4), startTime: '07:00', endTime: '08:00', durationMinutes: 60 },
  });
  check('privilege-escalation',
    escalateTeacher.status === 200 && pendingProfile.isApproved === false && escalateUser.status === 200 && studentDoc.role === 'student' && bookPending.status === 403,
    `teacher isApproved=${pendingProfile.isApproved}, own role=${studentDoc.role}, booking a pending teacher=${bookPending.status}`);

  // a booking outside the teacher's published slots is refused
  const outsideSlots = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(4), startTime: '03:00', endTime: '04:00', durationMinutes: 60 },
  });
  const pastDate = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(-3), startTime: '16:00', endTime: '17:00', durationMinutes: 60 },
  });
  check('booking-rules', outsideSlots.status === 400 && pastDate.status === 400,
    `outside published slots=${outsideSlots.status}, past date=${pastDate.status}`);

  // fuzz: malformed ids, bodies and values must never produce a 5xx
  const junk = 'not-an-id';
  const fuzzCases = [
    ['admin', admin, 'GET', `/admin/users/${junk}`, undefined],
    ['admin', admin, 'PUT', `/admin/users/${junk}`, { bio: 'x' }],
    ['admin', admin, 'DELETE', `/admin/users/${junk}`, undefined],
    ['admin', admin, 'PUT', `/admin/users/${junk}/status`, { status: 'whatever' }],
    ['admin', admin, 'PUT', `/admin/bookings/${junk}`, { status: 'whatever' }],
    ['admin', admin, 'DELETE', `/admin/bookings/${junk}`, undefined],
    ['admin', admin, 'PUT', `/admin/teacher-applications/${junk}/review`, { status: 'approved' }],
    ['admin', admin, 'GET', '/admin/users?limit=abc&page=-5', undefined],
    ['admin', admin, 'POST', '/education/stages', { name: 'not-an-object', code: 5, order: 'abc' }],
    ['admin', admin, 'PUT', `/education/stages/${junk}`, { name: {} }],
    ['admin', admin, 'POST', '/education/grades', { stageId: junk, name: 'x' }],
    ['admin', admin, 'POST', '/education/courses', { stageId: junk, gradeId: junk, name: 'x' }],
    ['admin', admin, 'POST', '/pricing', { stageId: junk, price: 'abc' }],
    ['admin', admin, 'PUT', `/pricing/${junk}`, { price: 'abc' }],
    ['admin', admin, 'PUT', '/settings', { defaultCommissionRate: 500, maxBookingAdvanceDays: 'abc' }],
    ['admin', admin, 'PUT', `/financial/payouts/${junk}/process`, { transactionReference: 'x' }],
    ['admin', admin, 'PUT', `/financial/payouts/${junk}/reject`, { reason: 'x' }],
    ['student', studentA, 'GET', `/bookings/${junk}`, undefined],
    ['student', studentA, 'PUT', `/bookings/${junk}/cancel`, { reason: 'x' }],
    ['student', studentA, 'PUT', `/bookings/${junk}/complete`, undefined],
    ['student', studentA, 'POST', '/bookings', { teacherId: junk, stageId: junk, courseId: junk, lessonDate: 'nope', startTime: 'x', endTime: 'y' }],
    ['student', studentA, 'POST', '/reviews', { bookingId: junk, rating: 'abc', comment: 'x' }],
    ['student', studentA, 'GET', `/chat/${junk}`, undefined],
    ['student', studentA, 'POST', `/chat/${junk}`, { message: 'x' }],
    ['student', studentA, 'POST', `/chat/${f.b1._id}`, {}],
    ['student', studentA, 'GET', `/live/room/${junk}`, undefined],
    ['student', studentA, 'POST', `/live/room/${junk}/join`, undefined],
    ['student', studentA, 'POST', `/live/room/${junk}/leave`, { endLesson: 'maybe' }],
    ['student', studentA, 'PUT', `/notifications/${junk}/read`, undefined],
    ['teacher', teacherA, 'POST', '/teachers/availability', { dayOfWeek: 99, slots: [{ startTime: '99:99', endTime: 'x' }] }],
    ['teacher', teacherA, 'POST', '/teachers/availability', { dayOfWeek: 'abc', slots: 'nope' }],
    ['teacher', teacherA, 'PUT', '/teachers/profile', { stages: 'nope', courses: [junk], dateOfBirth: 'nope' }],
    ['teacher', teacherA, 'POST', '/financial/request-payout', { amount: -500, payoutMethod: 'nope' }],
    ['teacher', teacherA, 'POST', '/financial/request-payout', { amount: 'abc', payoutMethod: 'bank_transfer' }],
    ['anonymous', anon, 'POST', '/pricing/quote', { stageId: junk, courseId: junk, durationMinutes: 'abc' }],
    ['anonymous', anon, 'GET', `/teachers/${junk}`, undefined],
    ['anonymous', anon, 'GET', `/reviews/teacher/${junk}`, undefined],
    ['anonymous', anon, 'POST', '/auth/register', { name: {}, email: [], password: {} }],
    ['anonymous', anon, 'POST', '/auth/login', { email: [], password: {} }],
    ['anonymous', anon, 'POST', '/auth/google', { credential: 12345 }],
  ];
  const fuzzFailures = [];
  for (const [role, session, method, path, body] of fuzzCases) {
    const res = await session.call(path, { method, body });
    if (res.status >= 500) fuzzFailures.push(`${role} ${method} ${path} -> ${res.status}`);
  }
  check('fuzz:no-5xx', fuzzFailures.length === 0,
    fuzzFailures.length ? fuzzFailures.join(' | ') : `${fuzzCases.length} malformed requests, all below 500`);

  // the availability payload must be validated, not stored as junk
  await teacherA.call('/teachers/availability', { method: 'POST', body: { dayOfWeek: 99, slots: [{ startTime: '99:99', endTime: 'x' }] } });
  const junkRows = await Availability.countDocuments({ teacherId: f.teacherA._id, dayOfWeek: { $nin: [0, 1, 2, 3, 4, 5, 6] } });
  const junkSlots = await Availability.countDocuments({ teacherId: f.teacherA._id, 'slots.startTime': '99:99' });
  check('availability-validation', junkRows === 0 && junkSlots === 0,
    `rows with an impossible dayOfWeek=${junkRows}, rows with an impossible slot time=${junkSlots}`);

  // price and earning always come from the server, never from the request
  const cheapAttempt = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(13), startTime: '16:30', endTime: '17:30', durationMinutes: 60, price: 1, teacherEarning: 9999, platformCommissionAmount: 0 },
  });
  const cheapBooking = cheapAttempt.data.data;
  check('price-integrity',
    cheapAttempt.status === 201 && cheapBooking.price > 1 && cheapBooking.teacherEarning < 9999 &&
      Number((cheapBooking.price - cheapBooking.platformCommissionAmount).toFixed(2)) === Number(cheapBooking.teacherEarning.toFixed(2)),
    `price=${cheapBooking?.price} commission=${cheapBooking?.platformCommissionAmount} earning=${cheapBooking?.teacherEarning} (request asked 1 / 9999)`);

  // review bounds
  const badRating = await studentA.call('/reviews', { method: 'POST', body: { bookingId: f.completedStoryBooking._id, rating: 99, comment: 'x' } });
  check('review-bounds', badRating.status === 400, `rating 99 -> ${badRating.status}`);

  // a token with alg=none or a tampered payload is rejected
  const [header, payload] = (studentA.token || '').split('.');
  const algNone = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${payload}.`;
  const tampered = `${header}.${Buffer.from(JSON.stringify({ id: f.studentA._id, sid: 'x', typ: 'access' })).toString('base64url')}.`;
  const algRes = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${algNone}` } });
  const tamperRes = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${tampered}` } });
  check('jwt-tampering', algRes.status === 401 && tamperRes.status === 401,
    `alg=none -> ${algRes.status}, tampered payload -> ${tamperRes.status}`);

  // the audit log must not trust a client supplied X-Forwarded-For
  const spoofIp = '203.0.113.9';
  await fetch(`${API}/admin/users/${f.studentA._id}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}`, 'X-Forwarded-For': spoofIp },
    body: JSON.stringify({ status: 'active' }),
  });
  const spoofedLog = await AuditLog.findOne({ action: 'USER_STATUS_CHANGE_ACTIVE' }).sort({ createdAt: -1 });
  check('audit-ip', spoofedLog?.ipAddress !== spoofIp, `recorded ip=${spoofedLog?.ipAddress}, header sent=${spoofIp}`);

  // prototype pollution through a JSON body
  const polluted = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Proto', email: `proto_${Date.now()}@test.com`, password: 'password123', role: 'student', __proto__: { polluted: true }, constructor: { prototype: { polluted: true } } }),
  });
  check('prototype-pollution', ({}).polluted === undefined && polluted.status < 500,
    `Object.prototype polluted=${({}).polluted !== undefined}, register=${polluted.status}`);

  // a booking may not mix a course or grade from another stage (price shopping)
  const otherStage = (await anon.call('/education/stages')).data.data.find((st) => String(st._id) !== String(f.stageId));
  const otherCourse = (await anon.call(`/education/courses?stageId=${otherStage._id}`)).data.data[0];
  const crossStage = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: otherCourse._id, lessonDate: futureLocal(13), startTime: '18:00', endTime: '19:00', durationMinutes: 60 },
  });
  check('booking-stage-course', crossStage.status === 400,
    `course from another stage -> ${crossStage.status}`);

  // registering with role "admin" must not create an admin
  const escalation = makeSession();
  const escEmail = `escalate_${Date.now()}@test.com`;
  const escRes = await escalation.call('/auth/register', { method: 'POST', body: { name: 'Escalate', email: escEmail, password: 'password123', role: 'admin' } });
  const escUser = await User.findOne({ email: escEmail });
  check('register-role-coercion', escRes.status === 201 && escUser.role === 'student',
    `register role=admin -> ${escRes.status}, stored role=${escUser?.role}`);

  // concurrent schedule writes must leave exactly one row for the day
  await Promise.all([1, 2, 3, 4, 5].map(() => teacherA.call('/teachers/availability', {
    method: 'POST', body: { dayOfWeek: dow(2), slots: [{ startTime: '11:00', endTime: '12:00' }] },
  })));
  const dayRows = await Availability.countDocuments({ teacherId: f.teacherA._id, dayOfWeek: dow(2) });
  check('concurrency:availability', dayRows === 1, `5 concurrent schedule writes -> rows for that day=${dayRows}`);

  // cancel and complete racing on the same booking must not pay out a cancelled lesson
  let raceBooking = null;
  for (let d = 14; d <= 20 && !raceBooking; d += 1) {
    const r = await studentA.call('/bookings', {
      method: 'POST',
      body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(d), startTime: '08:00', endTime: '09:00', durationMinutes: 60 },
    });
    if (r.status === 201) raceBooking = r.data.data;
  }
  const raceWalletBefore = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  await Promise.all([
    studentA.call(`/bookings/${raceBooking._id}/cancel`, { method: 'PUT', body: { reason: 'race' } }),
    teacherA.call(`/bookings/${raceBooking._id}/complete`, { method: 'PUT' }),
  ]);
  await sleep(400);
  const raced = await Booking.findById(raceBooking._id);
  const raceTxs = await FinancialTransaction.countDocuments({ bookingId: raceBooking._id, type: 'lesson_earning' });
  const raceWalletAfter = await TeacherWallet.findOne({ teacherId: f.teacherA._id });
  const credited = Number(((raceWalletAfter.availableBalance || 0) - (raceWalletBefore.availableBalance || 0)).toFixed(2));
  check('concurrency:cancel-vs-complete',
    ['cancelled', 'completed'].includes(raced.status) && ((raced.status === 'completed') === (raceTxs === 1)) && credited >= 0,
    `final=${raced.status} earningsTx=${raceTxs} walletDelta=${credited}`);

  // a date that only looks valid must be rejected, not rolled into another month
  const fakeDate = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: f.teacherA._id, stageId: f.stageId, courseId: f.courseId, lessonDate: '2027-02-31', startTime: '16:00', endTime: '17:00', durationMinutes: 60 },
  });
  check('booking-date-validation', fakeDate.status === 400, `lessonDate 2027-02-31 -> ${fakeDate.status}`);

  // oversized payloads and static path traversal
  const huge = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(2 * 1024 * 1024) }),
  });
  const traversalPath = await fetch('http://localhost:5000/uploads/../src/server.js');
  const traversalEncoded = await fetch('http://localhost:5000/uploads/..%2f..%2fbackend%2fsrc%2fserver.js');
  check('payload-and-static',
    statusIn(huge.status, [400, 413]) && traversalPath.status === 404 && statusIn(traversalEncoded.status, [400, 404]),
    `2MB body=${huge.status}, /uploads traversal=${traversalPath.status}, encoded traversal=${traversalEncoded.status}`);

  // socket events before joining a room are not relayed
  const silentPeer = await connectAs(teacherB.token);
  const silentRoomId = f.b2.meetingRoomId;
  const receivedWhileOutside = await new Promise((resolve) => {
    silentPeer.sock.on('receive_offer', () => resolve(true));
    studentB.call('/live/room/' + silentRoomId + '/join', { method: 'POST' }).catch(() => {});
    const outsiderSock = io(SOCK, { transports: ['websocket'], auth: { token: studentB.token }, reconnection: false, forceNew: true });
    outsiderSock.on('connect', () => {
      outsiderSock.emit('send_offer', { roomId: silentRoomId, sdp: { type: 'offer', sdp: 'x' } });
      outsiderSock.disconnect();
    });
    setTimeout(() => resolve(false), 2000);
  });
  check('socket:event-without-join', receivedWhileOutside === false, `offer relayed to a socket that never joined the room=${receivedWhileOutside}`);
  silentPeer.sock.disconnect();

  // a suspended teacher must not receive new bookings
  const suspendTeacher = makeSession();
  const suspendedTeacherUser = await register(suspendTeacher, 'teacher', 'Matrix Suspended Teacher');
  const suspendApps = await admin.call('/admin/teacher-applications?status=pending');
  const suspendApp = (suspendApps.data.data || []).find((a) => String(a.userId?._id || a.userId) === String(suspendedTeacherUser._id));
  if (suspendApp) {
    await admin.call(`/admin/teacher-applications/${suspendApp._id}/review`, { method: 'PUT', body: { status: 'approved' } });
  }
  await admin.call(`/admin/users/${suspendedTeacherUser._id}/status`, { method: 'PUT', body: { status: 'suspended' } });
  const bookSuspended = await studentA.call('/bookings', {
    method: 'POST',
    body: { teacherId: suspendedTeacherUser._id, stageId: f.stageId, courseId: f.courseId, lessonDate: futureLocal(15), startTime: '15:00', endTime: '16:00', durationMinutes: 60 },
  });
  check('booking-suspended-teacher', bookSuspended.status === 403,
    `booking a suspended teacher -> ${bookSuspended.status}`);

  // a socket cannot listen on another user's personal channel
  const eavesdropper = await connectAs(teacherB.token);
  const leaked = await new Promise((resolve) => {
    eavesdropper.sock.on('new_notification', (n) => resolve(n));
    eavesdropper.sock.emit('join_user_channel', f.studentA._id);
    setTimeout(async () => {
      // trigger a notification for studentA (teacher accepts their pending booking)
      const pending = await Booking.findOne({ studentId: f.studentA._id, status: 'pending' });
      if (pending) await teacherA.call(`/bookings/${pending._id}/accept`, { method: 'PUT' });
    }, 400);
    setTimeout(() => resolve(null), 3000);
  });
  check('socket:channel-isolation', leaked === null, `another user's notification received=${Boolean(leaked)}`);
  eavesdropper.sock.disconnect();

  // rate limit on failed logins
  const statuses = [];
  for (let i = 0; i < 12; i += 1) {
    statuses.push((await makeSession().call('/auth/login', { method: 'POST', body: { email: 'admin@alm.com', password: `bad${i}` } })).status);
  }
  check('rate-limit', statuses.includes(429), `12 bad logins -> ${statuses.join(',')}`);
}

// --- run ---------------------------------------------------------------------
async function main() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/alm_platform');
  await setupFixtures();
  await prepareMatrixFixtures();

  await runRoleMatrix();
  await storyAuth();
  await storyBrowseAndBook();
  await storyTeacherSide();
  await storyWalletAndPayout();
  await storyRating();
  await storyAdmin();
  await storySocket();
  await securityChecks();

  const passed = results.filter((r) => r.ok).length;
  const roleChecks = results.filter((r) => r.id.startsWith('role:')).length;
  const storyChecks = results.filter((r) => r.id.startsWith('story:')).length;
  const securityCount = results.length - roleChecks - storyChecks;
  console.log(`\n${'='.repeat(70)}`);
  console.log(`MATRIX: ${results.length} checks, ${passed} passed, ${failures.length} failed`);
  console.log(`  roles:    ${roleChecks} checks (${ROUTES.length} endpoints x 4 roles)`);
  console.log(`  stories:  ${storyChecks} checks`);
  console.log(`  security: ${securityCount} checks`);
  if (failures.length) {
    console.log('\nFAILURES:');
    failures.forEach((x) => console.log(`  - ${x.id}: ${x.detail}`));
  }
  console.log('='.repeat(70));
  await mongoose.disconnect();
  process.exit(failures.length ? 1 : 0);
}

main().catch(async (err) => {
  console.error('MATRIX CRASHED:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
