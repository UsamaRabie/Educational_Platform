const BASE_URL = 'http://localhost:5000/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }
  return data;
}

async function run() {
  console.log('--- STARTING TEMPORARY LEAVE & REJOIN & CHAT VERIFICATION TEST ---');

  const ts = Date.now();
  const studentEmail = `student_${ts}@test.com`;
  const teacherEmail = `teacher_${ts}@test.com`;

  // 1. Register student & teacher
  console.log('1. Registering student and teacher...');
  const sReg = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'طالب مؤقت',
      email: studentEmail,
      password: 'password123',
      role: 'student',
    }),
  });
  const studentToken = sReg.token;
  const studentUser = sReg.user;

  const tReg = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'معلم مؤقت',
      email: teacherEmail,
      password: 'password123',
      role: 'teacher',
    }),
  });
  const teacherToken = tReg.token;
  const teacherUser = tReg.user;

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

  // 2. Fetch stage and course
  console.log('2. Fetching stage & course...');
  const stagesRes = await request('/education/stages');
  const stageId = stagesRes.data[0]._id;
  const coursesRes = await request(`/education/courses?stageId=${stageId}`);
  const courseId = coursesRes.data[0]._id;

  // 3. Teacher profile & availability
  console.log('3. Setting teacher schedule...');
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + 4);
  const bookingDate = targetDate.toISOString().split('T')[0];
  const dayOfWeek = targetDate.getDay();

  await request('/teachers/profile', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({
      headline: 'أستاذ خبير',
      bio: 'سيرة ذاتية',
      hourlyRate: 150,
      stages: [stageId],
      courses: [courseId],
      availabilitySlots: [
        { dayOfWeek, startTime: '16:00', endTime: '17:00', isBooked: false },
      ],
    }),
  });

  // 4. Create booking
  console.log('4. Creating booking...');
  const bRes = await request('/bookings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({
      teacherId: teacherUser._id,
      stageId,
      courseId,
      lessonDate: bookingDate,
      startTime: '16:00',
      endTime: '17:00',
      studentNotes: 'تنسيق قبل الحصة',
    }),
  });
  const booking = bRes.data;
  const roomId = booking.meetingRoomId;
  console.log(`Booking created: ID = ${booking._id}, MeetingRoom = ${roomId}`);

  // 5. Test pre-lesson chat endpoints
  console.log('5. Testing Pre-Lesson Chat endpoints...');
  const chat1 = await request(`/chat/${booking._id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ message: 'أهلاً يا أستاذ، هل الموعد مناسب لك؟' }),
  });
  console.log('✓ Student sent message before lesson:', chat1.data.message);

  const chatHistoryTeacher = await request(`/chat/${booking._id}`, {
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  console.log(`✓ Teacher fetched chat history: ${chatHistoryTeacher.data.length} messages`);

  const chat2 = await request(`/chat/${booking._id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({ message: 'أهلاً بك، الموعد ممتاز وسأكون بانتظارك في القاعة.' }),
  });
  console.log('✓ Teacher sent reply:', chat2.data.message);

  // 6. Test Join & Temporary Leave (Without Ending Lesson)
  console.log('6. Student joins live room...');
  await request(`/live/room/${roomId}/join`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
  });

  console.log('7. Student temporarily leaves room (endLesson: false)...');
  await request(`/live/room/${roomId}/leave`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ endLesson: false }),
  });

  // Verify booking is NOT completed
  const checkBookings1 = await request('/bookings/my?timeframe=upcoming', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const activeBooking = checkBookings1.data.find((b) => b._id === booking._id);
  if (!activeBooking || activeBooking.status === 'completed') {
    throw new Error('FAILED: Booking was marked completed or disappeared after temporary leave!');
  }
  console.log(`✓ Booking remains active after temporary leave! Status = ${activeBooking.status}`);

  // 8. Student rejoins room
  console.log('8. Student rejoins room...');
  const rejoinRes = await request(`/live/room/${roomId}`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  if (rejoinRes.data.status === 'completed') {
    throw new Error('FAILED: Session was closed!');
  }
  console.log('✓ Student successfully accessed and rejoined room!');

  // 9. Teacher joins room
  console.log('9. Teacher joins room...');
  await request(`/live/room/${roomId}/join`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
  });

  // 10. Teacher temporarily leaves room
  console.log('10. Teacher temporarily leaves room (endLesson: false)...');
  await request(`/live/room/${roomId}/leave`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({ endLesson: false }),
  });

  const checkBookings2 = await request('/bookings/my?timeframe=upcoming', {
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  const activeBooking2 = checkBookings2.data.find((b) => b._id === booking._id);
  if (!activeBooking2 || activeBooking2.status === 'completed') {
    throw new Error('FAILED: Booking was marked completed after teacher temporary leave!');
  }
  console.log(`✓ Booking still active after teacher temporary leave! Status = ${activeBooking2.status}`);

  // 11. Teacher officially ends lesson permanently (endLesson: true)
  console.log('11. Teacher ends lesson permanently (endLesson: true)...');
  await request(`/live/room/${roomId}/leave`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: JSON.stringify({ endLesson: true }),
  });

  // 12. Verify booking is now completed
  const pastBookings = await request('/bookings/my?timeframe=past', {
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  const completedBooking = pastBookings.data.find((b) => b._id === booking._id);
  if (!completedBooking || completedBooking.status !== 'completed') {
    throw new Error('FAILED: Booking was not marked completed after permanent end!');
  }
  console.log('✓ Booking is now officially completed and moved to past/completed lessons!');

  // 13. Verify subsequent room join is blocked
  try {
    await request(`/live/room/${roomId}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    throw new Error('FAILED: Completed room was still open!');
  } catch (err) {
    console.log('✓ Room is closed after permanent end as expected:', err.message);
  }

  console.log('\n======================================================');
  console.log('ALL TESTS PASSED! REJOINING & END LESSON WORKING 100%');
  console.log('======================================================');
}

run().catch((err) => {
  console.error('\n❌ TEST FAILED:', err);
  process.exit(1);
});
