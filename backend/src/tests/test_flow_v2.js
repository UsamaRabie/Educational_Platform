const API_BASE = 'http://localhost:5000/api';

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `HTTP ${res.status}`);
    error.data = data;
    error.status = res.status;
    throw error;
  }
  return data;
}

async function runVerification() {
  console.log('====================================================');
  console.log('🚀 Starting Verification of Alm Platform New Features');
  console.log('====================================================\n');

  try {
    // 1. Log in Teacher
    console.log('🔹 1. Logging in Teacher (teacher.ahmed@alm.com)...');
    const teacherLogin = await request(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: {
        email: 'teacher.ahmed@alm.com',
        password: 'password123',
      },
    });
    const teacherToken = teacherLogin.token || teacherLogin.data?.token;
    const teacherId = teacherLogin.user?._id || teacherLogin.data?._id;
    console.log('✅ Teacher logged in successfully! ID:', teacherId);

    // 2. Log in Student
    console.log('\n🔹 2. Logging in Student (student.omar@alm.com)...');
    const studentLogin = await request(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: {
        email: 'student.omar@alm.com',
        password: 'password123',
      },
    });
    const studentToken = studentLogin.token || studentLogin.data?.token;
    const studentId = studentLogin.user?._id || studentLogin.data?._id;
    console.log('✅ Student logged in successfully! ID:', studentId);

    // 3. Teacher Sets 12-Hour Custom Slot (e.g. 5:30 PM -> 17:30 to 18:30)
    console.log('\n🔹 3. Testing Teacher Custom Slot Persistence (17:30 - 18:30)...');
    const targetDay = new Date().getDay();
    const customSlot = { startTime: '17:30', endTime: '18:30' };
    
    await request(`${API_BASE}/teachers/availability`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: {
        schedules: [
          {
            dayOfWeek: targetDay,
            slots: [customSlot, { startTime: '19:00', endTime: '20:00' }],
          },
        ],
        blockedDates: ['2026-12-31'],
      },
    });

    // Verify persistence via GET
    const availRes = await request(`${API_BASE}/teachers/availability`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });
    const dayItem = availRes.data.find((d) => d.dayOfWeek === targetDay);
    if (!dayItem || !dayItem.slots.some((s) => s.startTime === '17:30' && s.endTime === '18:30')) {
      throw new Error('Custom 12h slot 17:30-18:30 was not persisted in MongoDB!');
    }
    console.log('✅ Custom slot (17:30 - 18:30 / 05:30 مساءً) persisted and verified in DB!');

    // 4. Student Books Lesson from Teacher's Real Slot
    console.log('\n🔹 4. Testing Student Booking (Creates status: "pending")...');
    const stagesRes = await request(`${API_BASE}/education/stages`);
    const stageId = stagesRes.data[0]._id;
    const coursesRes = await request(`${API_BASE}/education/courses?stageId=${stageId}`);
    const courseId = coursesRes.data[0]._id;

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10 + Math.floor(Math.random() * 50));
    let bookingDateStr = futureDate.toISOString().split('T')[0];

    // The blocked date this test sets for the teacher is 2026-12-31; the random
    // booking date must never land on it, otherwise the test fails by chance.
    if (bookingDateStr === '2026-12-31') {
      futureDate.setDate(futureDate.getDate() + 1);
      bookingDateStr = futureDate.toISOString().split('T')[0];
    }

    const bookRes = await request(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        teacherId,
        stageId,
        courseId,
        lessonDate: bookingDateStr,
        startTime: '17:30',
        endTime: '18:30',
        durationMinutes: 60,
        studentNotes: 'مراجعة شاملة لاختبار منتصف الفصل',
      },
    });

    const bookingId = bookRes.data._id;
    const initialStatus = bookRes.data.status;
    console.log(`✅ Booking created! ID: ${bookingId}, Status: "${initialStatus}"`);
    if (initialStatus !== 'pending') {
      throw new Error(`Expected initial status to be "pending" but got "${initialStatus}"`);
    }

    // 5. Teacher Accepts Booking (status -> 'confirmed')
    console.log('\n🔹 5. Testing Teacher Acceptance Flow (PUT /api/bookings/:id/accept)...');
    const acceptRes = await request(`${API_BASE}/bookings/${bookingId}/accept`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${teacherToken}` },
    });

    if (acceptRes.data.status !== 'confirmed') {
      throw new Error(`Expected status "confirmed" after accept, got "${acceptRes.data.status}"`);
    }
    console.log('✅ Teacher accepted booking! Status is now "confirmed"');

    // 6. Direct Chat System Testing Between Student and Teacher
    console.log('\n🔹 6. Testing Direct Chat System (/api/chat/:bookingId)...');
    
    // Student sends message
    console.log('   -> Student sending chat message...');
    const studentMsgRes = await request(`${API_BASE}/chat/${bookingId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: { message: 'السلام عليكم يا أستاذ أحمد، هل نحتاج تجهيز كتاب الفصل الثاني؟' },
    });
    console.log('   ✅ Student message sent: ID', studentMsgRes.data._id);

    // Teacher sends reply
    console.log('   -> Teacher sending reply message...');
    const teacherMsgRes = await request(`${API_BASE}/chat/${bookingId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: { message: 'وعليكم السلام يا سارة، نعم يرجى تجهيزه وقمت برفع ملخص إضافي لكم.' },
    });
    console.log('   ✅ Teacher message sent: ID', teacherMsgRes.data._id);

    // Student fetches chat history
    console.log('   -> Fetching chat history for booking...');
    const chatHistoryRes = await request(`${API_BASE}/chat/${bookingId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const messages = chatHistoryRes.data || [];
    console.log(`   ✅ Chat history retrieved: ${messages.length} messages`);
    if (messages.length < 2) {
      throw new Error(`Expected at least 2 chat messages, got ${messages.length}`);
    }

    // 7. Testing Teacher Rejection Flow on another booking
    console.log('\n🔹 7. Testing Teacher Rejection Flow (PUT /api/bookings/:id/reject)...');
    const rejectBookingRes = await request(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: {
        teacherId,
        stageId,
        courseId,
        lessonDate: bookingDateStr,
        startTime: '19:00',
        endTime: '20:00',
        durationMinutes: 60,
        studentNotes: 'حجز تجريبي لاختبار الرفض',
      },
    });
    const rejectBookingId = rejectBookingRes.data._id;

    const rejectedRes = await request(`${API_BASE}/bookings/${rejectBookingId}/reject`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: { reason: 'المعلم غير متاح في هذه الساعة لارتباط طارئ' },
    });

    if (rejectedRes.data.status !== 'cancelled') {
      throw new Error(`Expected status "cancelled" after reject, got "${rejectedRes.data.status}"`);
    }
    console.log('✅ Teacher rejected booking with reason! Status is now "cancelled"');

    console.log('\n====================================================');
    console.log('🎉 ALL TESTS PASSED SUCCESSFULLY 100%!');
    console.log('====================================================');
    process.exit(0);
  } catch (error) {
    console.error('❌ Verification failed:', error.data || error.message);
    process.exit(1);
  }
}

runVerification();
