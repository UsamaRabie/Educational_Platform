import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from '../models/User.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { TeacherApplication } from '../models/TeacherApplication.js';
import { EducationalStage } from '../models/EducationalStage.js';
import { Course } from '../models/Course.js';
import { PricingRule } from '../models/PricingRule.js';
import { Booking } from '../models/Booking.js';
import { LiveSession } from '../models/LiveSession.js';
import { TeacherWallet } from '../models/TeacherWallet.js';
import { FinancialTransaction } from '../models/FinancialTransaction.js';
import { Payout } from '../models/Payout.js';
import { calculateLessonPrice } from '../services/pricingEngine.js';
import { checkSlotAvailability } from '../services/bookingService.js';
import { creditTeacherWallet } from '../services/walletService.js';

dotenv.config();

const runTests = async () => {
  console.log('====================================================');
  console.log('🚀 RUNNING COMPREHENSIVE PLATFORM CRUD & FLOW VERIFICATION');
  console.log('====================================================');

  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/alm_platform');
  console.log('✅ 1. Database Connection: Connected to MongoDB successfully');

  // Test 1: Google OAuth User Registration & Incomplete Profile Detection
  console.log('\n--- TEST 1: Google OAuth Registration & Incomplete Profile ---');
  // Clean up any previous test state for noura
  const existingGoogleTeacher = await User.findOne({ email: 'noura.teacher.google@gmail.com' });
  if (existingGoogleTeacher) {
    await TeacherProfile.deleteMany({ userId: existingGoogleTeacher._id });
    await TeacherApplication.deleteMany({ userId: existingGoogleTeacher._id });
    await TeacherWallet.deleteMany({ teacherId: existingGoogleTeacher._id });
    await User.deleteOne({ _id: existingGoogleTeacher._id });
  }

  const googleTeacher = await User.create({
    name: 'أ. نورة الغامدي (Google)',
    email: 'noura.teacher.google@gmail.com',
    googleId: 'google_oauth_noura_test',
    authProvider: 'google',
    role: 'teacher',
    status: 'active',
  });
  await TeacherProfile.create({
    userId: googleTeacher._id,
    isApproved: false,
    isProfileComplete: false,
  });
  await TeacherApplication.create({
    userId: googleTeacher._id,
    status: 'pending',
    isProfileComplete: false,
  });
  await TeacherWallet.create({ teacherId: googleTeacher._id });

  const profileBefore = await TeacherProfile.findOne({ userId: googleTeacher._id });
  if (profileBefore.isProfileComplete !== false) {
    throw new Error('Test 1 Failed: Google registered teacher must start with isProfileComplete === false');
  }
  console.log('✅ Google teacher registered successfully with isProfileComplete === false (Yellow Warning Banner Active)');

  // Test 2: Teacher Completes Profile with Quadruple Name, DOB, Files, and Saudi Curriculum
  console.log('\n--- TEST 2: Teacher Profile Onboarding & Saudi Curriculum Subjects ---');
  const intermediateStage = await EducationalStage.findOne({ code: 'INTERMEDIATE' });
  const fiqhCourses = await Course.find({ stageId: intermediateStage._id, code: { $in: ['FIQH-M1', 'FIQH-M2', 'MATH-M1'] } });

  profileBefore.quadrupleName = 'نورة بنت سالم بن راشد الغامدي';
  profileBefore.dateOfBirth = new Date('1990-05-15');
  profileBefore.graduationYear = 2013;
  profileBefore.universityDegreeFile = {
    title: 'وثيقة بكالوريوس الشريعة والدراسات الإسلامية',
    url: '/uploads/degree_noura_sample.pdf',
  };
  profileBefore.coursesCertificatesFile = {
    title: 'شهادة دورة طرق التدريس الحديثة',
    url: '/uploads/courses_noura_sample.pdf',
  };
  profileBefore.skills = ['شرح مبسط', 'تأسيس فقه وتوحيد', 'استراتيجيات الفهم السريع'];
  profileBefore.stages = [intermediateStage._id];
  profileBefore.courses = fiqhCourses.map((c) => c._id);
  profileBefore.isProfileComplete = true;
  await profileBefore.save();

  // Sync TeacherApplication
  await TeacherApplication.findOneAndUpdate(
    { userId: googleTeacher._id },
    {
      quadrupleName: profileBefore.quadrupleName,
      dateOfBirth: profileBefore.dateOfBirth,
      graduationYear: profileBefore.graduationYear,
      universityDegreeFile: profileBefore.universityDegreeFile,
      coursesCertificatesFile: profileBefore.coursesCertificatesFile,
      skills: profileBefore.skills,
      stages: profileBefore.stages,
      courses: profileBefore.courses,
      isProfileComplete: true,
    }
  );

  const profileAfter = await TeacherProfile.findOne({ userId: googleTeacher._id });
  if (!profileAfter.isProfileComplete || profileAfter.skills.length !== 3 || profileAfter.courses.length !== 3) {
    throw new Error('Test 2 Failed: Profile update did not properly persist required Saudi onboarding fields');
  }
  console.log(`✅ Teacher profile completed with:
     - Quadruple Name: ${profileAfter.quadrupleName}
     - DOB: ${profileAfter.dateOfBirth.toISOString().split('T')[0]}
     - Graduation Year: ${profileAfter.graduationYear}
     - Degree File: ${profileAfter.universityDegreeFile.title}
     - Skills (${profileAfter.skills.length}): ${profileAfter.skills.join(', ')}
     - Saudi Stage: ${intermediateStage.name.ar}
     - Saudi Subjects: ${fiqhCourses.map((c) => c.name.ar).join(' | ')}`);

  // Test 3: Teacher Visibility Gate (Unapproved Teachers MUST NOT appear to students)
  console.log('\n--- TEST 3: Teacher Approval Gate & Visibility to Students ---');
  // Query only approved active teachers (same filter used in /api/teachers)
  const visibleTeachersBefore = await TeacherProfile.find({ isApproved: true })
    .populate({
      path: 'userId',
      match: { status: 'active' },
    });
  const activeVisibleBefore = visibleTeachersBefore.filter((tp) => tp.userId !== null);
  const nouraVisible = activeVisibleBefore.some((tp) => tp.userId._id.toString() === googleTeacher._id.toString());
  if (nouraVisible) {
    throw new Error('Test 3 Failed: Unapproved teacher Noura appeared in public teacher search!');
  }
  console.log('✅ Unapproved teacher is strictly hidden from students.');

  // Test 4: Admin Reviews & Approves Teacher
  console.log('\n--- TEST 4: Admin Review & Approval Workflow ---');
  await TeacherApplication.findOneAndUpdate(
    { userId: googleTeacher._id },
    { status: 'approved', adminNotes: 'تم التحقق من الوثائق والشهادة الجامعية، الحساب معتمد.' }
  );
  await TeacherProfile.findOneAndUpdate(
    { userId: googleTeacher._id },
    { isApproved: true }
  );

  const visibleTeachersAfter = await TeacherProfile.find({ isApproved: true })
    .populate({
      path: 'userId',
      match: { status: 'active' },
    });
  const activeVisibleAfter = visibleTeachersAfter.filter((tp) => tp.userId !== null);
  const nouraNowVisible = activeVisibleAfter.some((tp) => tp.userId._id.toString() === googleTeacher._id.toString());
  if (!nouraNowVisible) {
    throw new Error('Test 4 Failed: Teacher did not become visible after admin approval');
  }
  console.log('✅ Admin approval successfully activated teacher visibility to students!');

  // Test 5: Fixed 1-Hour Lesson Duration & Dynamic Pricing Engine
  console.log('\n--- TEST 5: Fixed 1-Hour Lesson Pricing System ---');
  const quoteSec = await calculateLessonPrice({
    stageId: intermediateStage._id,
    durationMinutes: 60, // STRICT: 1 hour
  });
  if (quoteSec.durationMinutes !== 60 || quoteSec.price !== 120) {
    throw new Error(`Test 5 Failed: Expected 1-hour session price of 120 SAR for intermediate stage, got ${quoteSec.price}`);
  }
  console.log(`✅ 1-Hour Session Pricing: ${quoteSec.price} SAR (Net Teacher: ${quoteSec.teacherEarning} SAR, Platform: ${quoteSec.platformCommissionAmount} SAR)`);

  // Test 6: Booking Creation & Double Booking Prevention
  console.log('\n--- TEST 6: Booking Creation & Conflict Check ---');
  const studentOmar = await User.findOne({ email: 'student.omar@alm.com' });
  const teacherAhmed = await User.findOne({ email: 'teacher.ahmed@alm.com' });
  const mathCourse = await Course.findOne({ code: 'MATH-M1' });

  const testBooking = await Booking.create({
    bookingReference: `TEST-BKG-${Date.now()}`,
    studentId: studentOmar._id,
    teacherId: teacherAhmed._id,
    stageId: intermediateStage._id,
    courseId: mathCourse._id,
    lessonDate: new Date('2026-11-25'),
    startTime: '16:00',
    endTime: '17:00',
    durationMinutes: 60,
    price: 120,
    teacherEarning: 96,
    platformCommissionRate: 20,
    platformCommissionAmount: 24,
    currency: 'SAR',
    status: 'confirmed',
    meetingRoomId: `test-room-${Date.now()}`,
  });

  const conflict = await checkSlotAvailability({
    teacherId: teacherAhmed._id,
    lessonDate: new Date('2026-11-25'),
    startTime: '16:00',
    endTime: '17:00',
  });
  if (conflict.available) {
    throw new Error('Test 6 Failed: Conflict detector allowed a duplicate overlapping booking!');
  }
  console.log('✅ Booking created and conflict detector prevented double-booking.');

  // Test 7: Full Admin CRUD Operations (Users, Bookings, Pricing Rules)
  console.log('\n--- TEST 7: Admin Full CRUD Operations (Create, Read, Update, Delete) ---');
  // 7A: User CRUD
  const tempUser = await User.create({
    name: 'مستخدم تجريبي للحذف',
    email: `temp_${Date.now()}@alm.com`,
    password: 'password123',
    role: 'student',
    status: 'active',
  });
  console.log('  -> Admin Create User: OK (ID: ' + tempUser._id + ')');

  tempUser.name = 'مستخدم تجريبي بعد التعديل';
  tempUser.phone = '+966599998877';
  await tempUser.save();
  const readUser = await User.findById(tempUser._id);
  if (readUser.name !== 'مستخدم تجريبي بعد التعديل') throw new Error('User Update failed');
  console.log('  -> Admin Update User: OK');

  await User.findByIdAndDelete(tempUser._id);
  const deletedCheck = await User.findById(tempUser._id);
  if (deletedCheck !== null) throw new Error('User Delete failed');
  console.log('  -> Admin Delete User: OK');

  // 7B: Booking CRUD
  testBooking.status = 'completed';
  testBooking.teacherNotes = 'أكمل الطالب الحصة بكفاءة ممتازة';
  await testBooking.save();
  const readBooking = await Booking.findById(testBooking._id);
  if (readBooking.status !== 'completed') throw new Error('Booking Update failed');
  console.log('  -> Admin Update Booking: OK');

  await Booking.findByIdAndDelete(testBooking._id);
  const deletedBkgCheck = await Booking.findById(testBooking._id);
  if (deletedBkgCheck !== null) throw new Error('Booking Delete failed');
  console.log('  -> Admin Delete Booking: OK');

  // 7C: Pricing Rule CRUD
  const tempRule = await PricingRule.create({
    stageId: intermediateStage._id,
    durationMinutes: 60,
    price: 135,
    currency: 'SAR',
    notes: 'قاعدة تجريبية للاختبار',
  });
  console.log('  -> Admin Create Pricing Rule: OK (ID: ' + tempRule._id + ')');

  tempRule.price = 145;
  await tempRule.save();
  const readRule = await PricingRule.findById(tempRule._id);
  if (readRule.price !== 145) throw new Error('Pricing Rule Update failed');
  console.log('  -> Admin Update Pricing Rule: OK');

  await PricingRule.findByIdAndDelete(tempRule._id);
  const deletedRuleCheck = await PricingRule.findById(tempRule._id);
  if (deletedRuleCheck !== null) throw new Error('Pricing Rule Delete failed');
  console.log('  -> Admin Delete Pricing Rule: OK');

  // Test 8: Teacher Payout Request & Admin Manual Transfer Processing
  console.log('\n--- TEST 8: Teacher Payout Request & Admin Transfer ---');
  let teacherWallet = await TeacherWallet.findOne({ teacherId: teacherAhmed._id });
  if (!teacherWallet || teacherWallet.availableBalance < 500) {
    if (!teacherWallet) {
      teacherWallet = await TeacherWallet.create({ teacherId: teacherAhmed._id, availableBalance: 1500, totalEarned: 2000 });
    } else {
      teacherWallet.availableBalance = 1500;
      await teacherWallet.save();
    }
  }
  const startAvailable = teacherWallet.availableBalance;
  const payoutAmount = 500;

  // Teacher submits payout request using service
  const { requestTeacherPayout, completeTeacherPayout } = await import('../services/walletService.js');
  const payoutReq = await requestTeacherPayout(
    teacherAhmed._id,
    payoutAmount,
    'bank_transfer',
    {
      bankName: 'مصرف الراجحي',
      accountHolderName: teacherAhmed.name,
      iban: 'SA0380000000000000000001',
    }
  );
  console.log(`  -> Teacher submitted payout request for ${payoutAmount} SAR (Status: ${payoutReq.status}, Ref: ${payoutReq.payoutNumber})`);

  // Admin transfers money manually and marks completed
  const adminUser = await User.findOne({ role: 'admin' });
  const completedPayout = await completeTeacherPayout(
    payoutReq._id,
    adminUser._id,
    `TRX-SAUDI-${Date.now()}`
  );

  const updatedWallet = await TeacherWallet.findOne({ teacherId: teacherAhmed._id });
  if (updatedWallet.availableBalance !== Number((startAvailable - payoutAmount).toFixed(2))) {
    throw new Error('Test 8 Failed: Teacher wallet was not properly deducted upon payout completion');
  }
  console.log(`✅ Payout processed and wallet automatically updated:
     - Transferred: ${payoutAmount} SAR
     - Ref: ${completedPayout.transactionReference}
     - New Available Balance: ${updatedWallet.availableBalance} SAR
     - Total Withdrawn: ${updatedWallet.totalWithdrawn} SAR`);

  console.log('\n====================================================');
  console.log('🎉 ALL INTEGRATION & CRUD TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');

  process.exit(0);
};

runTests().catch((err) => {
  console.error('\n❌ TEST RUN FAILED:', err);
  process.exit(1);
});
