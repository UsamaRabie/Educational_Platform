import assert from 'assert';

const API_BASE = 'http://localhost:5000/api';

async function req(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function runPersistenceTests() {
  console.log('\n=== RUNNING COMPREHENSIVE CRUD PERSISTENCE AUDIT ===\n');

  // 1. Teacher Login
  console.log('[1] Logging in as teacher (teacher.ahmed@alm.com)...');
  const loginRes = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'teacher.ahmed@alm.com', password: 'password123' }),
  });
  assert.strictEqual(loginRes.status, 200, 'Teacher login failed');
  const teacherToken = loginRes.data.token;
  const teacherId = loginRes.data.user._id;
  console.log('✓ Teacher logged in successfully. ID:', teacherId);

  // 2. Initial Teacher Availability Fetch
  console.log('\n[2] Fetching initial availability for teacher...');
  const initAvail = await req('/teachers/availability', { token: teacherToken });
  assert.strictEqual(initAvail.status, 200, 'Failed to fetch availability');
  assert.strictEqual(initAvail.data.data.length, 7, 'Must have 7 days initialized');
  console.log('✓ 7 days verified in DB.');

  // Find Sunday (dayOfWeek: 0)
  const sundayBefore = initAvail.data.data.find((d) => d.dayOfWeek === 0);
  const initialSundaySlotsCount = sundayBefore.slots.length;
  console.log(`Initial Sunday slots count: ${initialSundaySlotsCount}`);

  // 3. Test SLOT ADDITION: Add a unique slot to Sunday
  console.log('\n[3] Testing SLOT ADDITION (immediate DB persistence)...');
  const testSlot = { startTime: '07:15', endTime: '08:15' };
  const updatedSundaySlots = [...sundayBefore.slots, testSlot];

  // Emulate TeacherSchedule.jsx persistAvailability
  const saveAddRes = await req('/teachers/availability', {
    method: 'POST',
    token: teacherToken,
    body: JSON.stringify({
      dayOfWeek: 0,
      slots: updatedSundaySlots,
    }),
  });
  assert.strictEqual(saveAddRes.status, 200, 'Saving added slot failed');
  console.log('✓ API responded 200 for slot addition.');

  // SIMULATE PAGE REFRESH: Fetch from DB in a completely fresh GET request
  console.log('Simulating browser refresh (re-fetching from DB)...');
  const refreshAfterAdd = await req('/teachers/availability', { token: teacherToken });
  const sundayAfterAdd = refreshAfterAdd.data.data.find((d) => d.dayOfWeek === 0);
  const hasAddedSlot = sundayAfterAdd.slots.some(
    (s) => s.startTime === '07:15' && s.endTime === '08:15'
  );
  assert.strictEqual(hasAddedSlot, true, 'CRITICAL: Added slot was NOT found in DB after refresh!');
  assert.strictEqual(sundayAfterAdd.slots.length, initialSundaySlotsCount + 1, 'Slots count mismatch');
  console.log('✓ SUCCESS: Added slot successfully persisted to MongoDB and survived browser refresh!');

  // 4. Test TIME EDIT: Modify the added slot from 07:15 to 07:30
  console.log('\n[4] Testing TIME EDIT (immediate DB persistence)...');
  const modifiedSundaySlots = sundayAfterAdd.slots.map((s) =>
    s.startTime === '07:15' ? { startTime: '07:30', endTime: '08:30' } : s
  );

  const saveEditRes = await req('/teachers/availability', {
    method: 'POST',
    token: teacherToken,
    body: JSON.stringify({
      dayOfWeek: 0,
      slots: modifiedSundaySlots,
    }),
  });
  assert.strictEqual(saveEditRes.status, 200, 'Saving time edit failed');

  // Refetch to verify persistence
  const refreshAfterEdit = await req('/teachers/availability', { token: teacherToken });
  const sundayAfterEdit = refreshAfterEdit.data.data.find((d) => d.dayOfWeek === 0);
  const hasModifiedSlot = sundayAfterEdit.slots.some(
    (s) => s.startTime === '07:30' && s.endTime === '08:30'
  );
  assert.strictEqual(hasModifiedSlot, true, 'CRITICAL: Modified time slot was NOT found in DB after refresh!');
  console.log('✓ SUCCESS: Modified slot time persisted to MongoDB and survived browser refresh!');

  // 5. Test SLOT DELETION: Delete the slot from Sunday
  console.log('\n[5] Testing SLOT DELETION (immediate DB persistence)...');
  const slotsWithoutTest = sundayAfterEdit.slots.filter(
    (s) => !(s.startTime === '07:30' && s.endTime === '08:30')
  );

  const saveDeleteRes = await req('/teachers/availability', {
    method: 'POST',
    token: teacherToken,
    body: JSON.stringify({
      dayOfWeek: 0,
      slots: slotsWithoutTest,
    }),
  });
  assert.strictEqual(saveDeleteRes.status, 200, 'Saving slot deletion failed');

  // SIMULATE PAGE REFRESH: Fresh GET request to ensure deletion permanently saved
  console.log('Simulating browser refresh (re-fetching from DB)...');
  const refreshAfterDelete = await req('/teachers/availability', { token: teacherToken });
  const sundayAfterDelete = refreshAfterDelete.data.data.find((d) => d.dayOfWeek === 0);
  const isDeletedGone = !sundayAfterDelete.slots.some(
    (s) => s.startTime === '07:30' || s.startTime === '07:15'
  );
  assert.strictEqual(isDeletedGone, true, 'CRITICAL: Deleted slot REVERTED after refresh!');
  assert.strictEqual(sundayAfterDelete.slots.length, initialSundaySlotsCount, 'Slots count did not revert to original');
  console.log('✓ SUCCESS: Slot deletion permanently persisted in MongoDB! No reverting on refresh!');

  // 6. Test BLOCKED DATES CRUD
  console.log('\n[6] Testing BLOCKED DATES CRUD (immediate DB persistence)...');
  const testBlockedDate = '2026-12-25';
  const saveBlockRes = await req('/teachers/availability', {
    method: 'POST',
    token: teacherToken,
    body: JSON.stringify({
      blockedDates: [testBlockedDate],
    }),
  });
  assert.strictEqual(saveBlockRes.status, 200, 'Saving blocked date failed');

  // Refetch
  const refreshAfterBlock = await req('/teachers/availability', { token: teacherToken });
  const blockedDatesInDb = (refreshAfterBlock.data.data[0].blockedDates || []).map((d) => d.split('T')[0]);
  assert.strictEqual(blockedDatesInDb.includes(testBlockedDate), true, 'Blocked date missing in DB');
  console.log('✓ Blocked date successfully saved to MongoDB and verified.');

  // Remove blocked date
  await req('/teachers/availability', {
    method: 'POST',
    token: teacherToken,
    body: JSON.stringify({
      blockedDates: [],
    }),
  });
  const refreshAfterUnblock = await req('/teachers/availability', { token: teacherToken });
  const blockedAfterUnblock = refreshAfterUnblock.data.data[0].blockedDates || [];
  assert.strictEqual(blockedAfterUnblock.length, 0, 'Blocked date was not removed');
  console.log('✓ Blocked date removed and verified in DB.');

  // 7. Admin Login & User CRUD
  console.log('\n[7] Testing ADMIN USERS CRUD (immediate DB persistence)...');
  const adminLoginRes = await req('/auth/admin-login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@alm.com', password: 'password123' }),
  });
  assert.strictEqual(adminLoginRes.status, 200, 'Admin login failed');
  const adminToken = adminLoginRes.data.token;

  // Fetch users
  const usersRes = await req('/admin/users', { token: adminToken });
  assert.strictEqual(usersRes.status, 200);
  const student = usersRes.data.data.find((u) => u.email === 'student.omar@alm.com');
  assert.ok(student, 'Student omar not found');

  // Update user details
  const originalName = student.name;
  const tempName = 'سارة التميمي - محدثة';
  const updateRes = await req(`/admin/users/${student._id}`, {
    method: 'PUT',
    token: adminToken,
    body: JSON.stringify({ name: tempName, phone: '0555555555' }),
  });
  assert.strictEqual(updateRes.status, 200, 'Admin update user failed');

  // Refetch user to verify DB persistence
  const verifyUserRes = await req('/admin/users', { token: adminToken });
  const verifiedStudent = verifyUserRes.data.data.find((u) => u._id === student._id);
  assert.strictEqual(verifiedStudent.name, tempName, 'Updated name was not persisted in DB');
  console.log('✓ Admin User update verified in MongoDB.');

  // Restore name
  await req(`/admin/users/${student._id}`, {
    method: 'PUT',
    token: adminToken,
    body: JSON.stringify({ name: originalName, phone: student.phone }),
  });
  console.log('✓ User details restored cleanly.');

  // 8. Admin Pricing CRUD
  console.log('\n[8] Testing ADMIN PRICING CRUD (immediate DB persistence)...');
  // Get a stage
  const stagesRes = await req('/education/stages?activeOnly=true');
  const stage = stagesRes.data.data[0];

  // CREATE pricing rule
  const createPricingRes = await req('/pricing', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      stageId: stage._id,
      durationMinutes: 60,
      price: 220,
      currency: 'SAR',
      notes: 'قاعدة تسعير تجريبية للاختبار',
    }),
  });
  assert.strictEqual(createPricingRes.status, 201, 'Create pricing rule failed');
  const newRuleId = createPricingRes.data.data._id;
  console.log('✓ Pricing rule created in DB with ID:', newRuleId);

  // UPDATE pricing rule
  const updatePricingRes = await req(`/pricing/${newRuleId}`, {
    method: 'PUT',
    token: adminToken,
    body: JSON.stringify({
      price: 250,
      notes: 'تم تعديل السعر إلى 250',
    }),
  });
  assert.strictEqual(updatePricingRes.status, 200, 'Update pricing rule failed');

  // Refetch to verify update persisted
  const pricingListRes = await req('/pricing', { token: adminToken });
  const foundRule = pricingListRes.data.data.find((r) => r._id === newRuleId);
  assert.ok(foundRule, 'Created pricing rule not found in list');
  assert.strictEqual(foundRule.price, 250, 'Updated price was not persisted');
  console.log('✓ Pricing rule update verified in DB.');

  // DELETE pricing rule
  const deletePricingRes = await req(`/pricing/${newRuleId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.strictEqual(deletePricingRes.status, 200, 'Delete pricing rule failed');

  // Refetch to verify deletion
  const pricingListAfterDelete = await req('/pricing', { token: adminToken });
  const stillExists = pricingListAfterDelete.data.data.some((r) => r._id === newRuleId);
  assert.strictEqual(stillExists, false, 'Deleted pricing rule still exists in DB');
  console.log('✓ Pricing rule deletion verified in DB.');

  // 9. Teacher Profile Saudi Curriculum & Stages Derivation
  console.log('\n[9] Testing TEACHER PROFILE CRUD & STAGE DERIVATION...');
  const coursesRes = await req('/education/courses?activeOnly=true');
  const sampleCourses = coursesRes.data.data.slice(0, 3);
  const sampleCourseIds = sampleCourses.map((c) => c._id);

  const profileUpdateRes = await req('/teachers/profile', {
    method: 'PUT',
    token: teacherToken,
    body: JSON.stringify({
      quadrupleName: 'أحمد بن عبد الله السالم الشمري',
      graduationYear: 2017,
      skills: ['شرح مبسط', 'حل تدريبات المناهج', 'استراتيجيات تحصيل دراسي'],
      courses: sampleCourseIds,
      headline: 'معلم متخصص في المناهج والمقررات السعودية',
      bio: 'خبرة تزيد عن 8 سنوات في تدريس المناهج السعودية لكافة المراحل الدراسية',
      experienceYears: 8,
    }),
  });
  assert.strictEqual(profileUpdateRes.status, 200, 'Teacher profile update failed');

  // Verify profile via /auth/me
  const meRes = await req('/auth/me', { token: teacherToken });
  assert.strictEqual(meRes.status, 200);
  assert.strictEqual(meRes.data.profile.quadrupleName, 'أحمد بن عبد الله السالم الشمري');
  assert.strictEqual(meRes.data.profile.courses.length, 3, 'Courses length mismatch');
  assert.ok(meRes.data.profile.stages.length > 0, 'Stages array must be automatically populated from courses');
  console.log('✓ Teacher profile and derived stages verified in DB.');

  console.log('\n======================================================');
  console.log('ALL CRUD OPERATIONS AUDITED AND FULLY PERSISTENT IN DB!');
  console.log('100% SUCCESS: No in-memory loss, NO reverting on refresh!');
  console.log('======================================================\n');
}

runPersistenceTests().catch((err) => {
  console.error('\n❌ PERSISTENCE AUDIT FAILED:', err);
  process.exit(1);
});
