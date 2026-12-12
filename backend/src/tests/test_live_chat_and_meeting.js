import { io } from '../../../frontend/node_modules/socket.io-client/build/esm/index.js';

const BASE_URL = 'http://localhost:5000/api';
const SOCKET_URL = 'http://localhost:5000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`Invalid JSON from ${path} (${res.status}): ${text.slice(0, 150)}`);
  }
  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }
  return data;
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runTest() {
  console.log('--- STARTING COMPREHENSIVE LIVE CHAT & MEETING ROOM TEST ---');

  const ts = Date.now();
  const studentEmail = `student_${ts}@test.com`;
  const teacherEmail = `teacher_${ts}@test.com`;

  // 1. Register student & teacher
  console.log('1. Registering student and teacher...');
  const studentReg = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'طالب الاختبار',
      email: studentEmail,
      password: 'password123',
      role: 'student',
    }),
  });
  const studentToken = studentReg.token;
  const studentUser = studentReg.user;

  const teacherReg = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'معلم الاختبار',
      email: teacherEmail,
      password: 'password123',
      role: 'teacher',
    }),
  });
  const teacherToken = teacherReg.token;
  const teacherUser = teacherReg.user;

  // Teachers must be approved before students can book with them, so approve the
  // test teacher through the admin API exactly like a real admin would.
  const adminLogin = await request('/auth/admin-login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'admin@alm.com',
      password: process.env.SEED_ADMIN_PASSWORD || 'password123',
    }),
  });
  const adminToken = adminLogin.token;
  const pendingApps = await request('/admin/teacher-applications?status=pending', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const testApp = (pendingApps.data || []).find(
    (app) => String(app.userId?._id || app.userId) === String(teacherUser._id)
  );
  if (testApp) {
    await request(`/admin/teacher-applications/${testApp._id}/review`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'approved' }),
    });
  }

  // 2. Fetch stages and courses
  console.log('2. Fetching stages and courses...');
  const stagesRes = await request('/education/stages');
  const stages = stagesRes.data || [];
  if (stages.length === 0) throw new Error('No education stages found');
  const stageId = stages[0]._id;

  const coursesRes = await request(`/education/courses?stageId=${stageId}`);
  const courses = coursesRes.data || [];
  if (courses.length === 0) throw new Error('No courses found');
  const courseId = courses[0]._id;

  // 3. Teacher profile setup & availability matching target date
  console.log('3. Setting up teacher profile & schedule...');
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + 5);
  const bookingDate = targetDate.toISOString().split('T')[0];
  const dayOfWeek = targetDate.getDay();

  await request('/teachers/profile', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({
      headline: 'خبير في تدريس المواد',
      bio: 'خبرة أكثر من 10 سنوات',
      hourlyRate: 150,
      stages: [stageId],
      courses: [courseId],
      availabilitySlots: [
        { dayOfWeek, startTime: '10:00', endTime: '11:00', isBooked: false },
      ],
    }),
  });

  // 4. Student creates booking
  console.log('4. Student books lesson...');
  const bookingRes = await request('/bookings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({
      teacherId: teacherUser._id,
      stageId,
      courseId,
      lessonDate: bookingDate,
      startTime: '10:00',
      endTime: '11:00',
      studentNotes: 'أريد مراجعة الدرس الأول بالتفصيل',
    }),
  });

  const booking = bookingRes.data;
  console.log(`Booking created: ID = ${booking._id}, MeetingRoom = ${booking.meetingRoomId}`);

  // 5. Connect WebSockets for Student and Teacher
  console.log('5. Connecting WebSockets for both Student and Teacher...');
  // Sockets must authenticate with the user's access token.
  const studentSocket = io(SOCKET_URL, { transports: ['websocket'], auth: { token: studentToken } });
  const teacherSocket = io(SOCKET_URL, { transports: ['websocket'], auth: { token: teacherToken } });

  await Promise.all([
    new Promise((resolve) => studentSocket.on('connect', resolve)),
    new Promise((resolve) => teacherSocket.on('connect', resolve)),
  ]);
  console.log('Sockets successfully connected to backend!');

  // 6. Test Direct Lesson Chat
  console.log('6. Testing Direct Lesson Chat between Student & Teacher...');
  studentSocket.emit('join_chat_channel', booking._id);
  teacherSocket.emit('join_chat_channel', booking._id);
  await wait(300);

  let teacherReceivedDirectMsg = null;
  teacherSocket.on('direct_chat_message', (msg) => {
    teacherReceivedDirectMsg = msg;
  });

  let studentReceivedDirectMsg = null;
  studentSocket.on('direct_chat_message', (msg) => {
    studentReceivedDirectMsg = msg;
  });

  // Student sends message via API
  console.log('Student sending direct chat message via API...');
  const msg1 = await request(`/chat/${booking._id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ message: 'السلام عليكم يا أستاذ، هل سنبدأ بالوحدة الأولى؟' }),
  });

  await wait(500);
  if (!teacherReceivedDirectMsg || teacherReceivedDirectMsg.message !== 'السلام عليكم يا أستاذ، هل سنبدأ بالوحدة الأولى؟') {
    throw new Error('Teacher failed to receive direct chat message in real-time over socket');
  }
  console.log('✓ Teacher received Student message over Socket in real-time!');

  // Teacher replies via API
  console.log('Teacher replying to message via API...');
  const msg2 = await request(`/chat/${booking._id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({ message: 'وعليكم السلام، نعم جهز كراسة الملاحظات وسنبدأ بالوحدة الأولى.' }),
  });

  await wait(500);
  if (!studentReceivedDirectMsg || studentReceivedDirectMsg.message !== 'وعليكم السلام، نعم جهز كراسة الملاحظات وسنبدأ بالوحدة الأولى.') {
    throw new Error('Student failed to receive teacher reply in real-time over socket');
  }
  console.log('✓ Student received Teacher reply over Socket in real-time!');

  // Verify chat history via GET /api/chat/:bookingId
  const history = await request(`/chat/${booking._id}`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const historyList = history.data || [];
  if (historyList.length < 2) {
    throw new Error(`Expected at least 2 chat messages in history, got ${historyList.length}`);
  }
  console.log(`✓ Chat history verified in MongoDB (${historyList.length} messages)`);

  // 7. Test WebRTC Live Lesson Room Signaling & Features
  console.log('7. Testing Live Meeting Room WebRTC signaling, in-room chat & whiteboard...');
  const roomId = booking.meetingRoomId;

  let teacherJoinedReceived = false;
  let teacherReceivedOffer = null;
  let studentReceivedAnswer = null;
  let teacherReceivedCandidate = null;
  let teacherReceivedInRoomChat = null;
  let teacherReceivedStroke = null;
  let studentReceivedClear = false;

  teacherSocket.on('peer_joined', (data) => {
    teacherJoinedReceived = true;
  });

  teacherSocket.on('receive_offer', (data) => {
    teacherReceivedOffer = data;
  });

  studentSocket.on('receive_answer', (data) => {
    studentReceivedAnswer = data;
  });

  teacherSocket.on('receive_ice_candidate', (data) => {
    teacherReceivedCandidate = data;
  });

  teacherSocket.on('receive_room_chat', (data) => {
    teacherReceivedInRoomChat = data;
  });

  teacherSocket.on('receive_whiteboard_stroke', (data) => {
    teacherReceivedStroke = data;
  });

  studentSocket.on('receive_whiteboard_clear', () => {
    studentReceivedClear = true;
  });

  // Teacher joins room first
  teacherSocket.emit('join_lesson_room', { roomId, user: teacherUser });
  await wait(200);

  // Student joins room
  studentSocket.emit('join_lesson_room', { roomId, user: studentUser });
  await wait(400);

  if (!teacherJoinedReceived) {
    throw new Error('Teacher did not receive peer_joined when student entered');
  }
  console.log('✓ Teacher received peer_joined event when Student entered!');

  // Student sends WebRTC offer
  const fakeSdpOffer = { type: 'offer', sdp: 'v=0\r\no=alice 2890844526 2890844526 IN IP4 127.0.0.1\r\ns=-\r\n' };
  studentSocket.emit('send_offer', { roomId, sdp: fakeSdpOffer });
  await wait(300);

  if (!teacherReceivedOffer || teacherReceivedOffer.sdp.type !== 'offer') {
    throw new Error('Teacher did not receive WebRTC offer');
  }
  console.log('✓ Teacher received WebRTC offer!');

  // Teacher sends WebRTC answer
  const fakeSdpAnswer = { type: 'answer', sdp: 'v=0\r\no=bob 2890844527 2890844527 IN IP4 127.0.0.1\r\ns=-\r\n' };
  teacherSocket.emit('send_answer', { roomId, sdp: fakeSdpAnswer });
  await wait(300);

  if (!studentReceivedAnswer || studentReceivedAnswer.sdp.type !== 'answer') {
    throw new Error('Student did not receive WebRTC answer');
  }
  console.log('✓ Student received WebRTC answer!');

  // Student sends ICE candidate
  const fakeCandidate = { candidate: 'candidate:1 1 UDP 2130706431 192.168.1.1 50000 typ host', sdpMid: '0', sdpMLineIndex: 0 };
  studentSocket.emit('send_ice_candidate', { roomId, candidate: fakeCandidate });
  await wait(300);

  if (!teacherReceivedCandidate || !teacherReceivedCandidate.candidate) {
    throw new Error('Teacher did not receive ICE candidate');
  }
  console.log('✓ Teacher received ICE candidate!');

  // Test In-Room Chat during meeting
  studentSocket.emit('send_room_chat', {
    roomId,
    message: 'رسالة داخل قاعة الدرس المباشر',
    user: studentUser,
  });
  await wait(400);

  if (!teacherReceivedInRoomChat || teacherReceivedInRoomChat.message !== 'رسالة داخل قاعة الدرس المباشر') {
    throw new Error('In-room chat was not received by teacher');
  }
  console.log('✓ In-room live chat received successfully by Teacher!');

  // Test Whiteboard synchronization
  const strokeData = { x0: 10, y0: 20, x1: 50, y1: 80, color: '#C8802E', lineWidth: 4 };
  studentSocket.emit('whiteboard_stroke', { roomId, strokeData });
  await wait(300);

  if (!teacherReceivedStroke || teacherReceivedStroke.x1 !== 50) {
    throw new Error('Whiteboard stroke was not received by teacher');
  }
  console.log('✓ Whiteboard stroke synchronized perfectly in real-time!');

  // Teacher clears whiteboard
  teacherSocket.emit('whiteboard_clear', { roomId });
  await wait(300);

  if (!studentReceivedClear) {
    throw new Error('Whiteboard clear was not received by student');
  }
  console.log('✓ Whiteboard clear synchronized perfectly!');

  // Clean disconnect
  studentSocket.disconnect();
  teacherSocket.disconnect();

  console.log('\n======================================================');
  console.log('ALL TESTS PASSED! CHAT AND LIVE MEETING ARE 100% OPERATIONAL');
  console.log('======================================================');
}

runTest().catch((err) => {
  console.error('\n❌ TEST FAILED:', err);
  process.exit(1);
});
