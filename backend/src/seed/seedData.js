import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from '../models/User.js';
import { EducationalStage } from '../models/EducationalStage.js';
import { Grade } from '../models/Grade.js';
import { Course } from '../models/Course.js';
import { TeacherProfile } from '../models/TeacherProfile.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { TeacherApplication } from '../models/TeacherApplication.js';
import { PricingRule } from '../models/PricingRule.js';
import { Availability } from '../models/Availability.js';
import { Booking } from '../models/Booking.js';
import { LiveSession } from '../models/LiveSession.js';
import { TeacherWallet } from '../models/TeacherWallet.js';
import { FinancialTransaction } from '../models/FinancialTransaction.js';
import { Payout } from '../models/Payout.js';
import { Review } from '../models/Review.js';
import { Notification } from '../models/Notification.js';
import { PlatformSettings } from '../models/PlatformSettings.js';
import { AuditLog } from '../models/AuditLog.js';

dotenv.config();

// Demo passwords are never hardcoded: they come from the environment. In
// production the script refuses to run without them, so the well-known demo
// password from this public repository cannot end up on a live deployment.
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
// Seeding a production database is off unless someone turns it on deliberately:
// this script wipes every collection it seeds and recreates the demo accounts.
const ALLOW_PROD_SEED = process.env.ALLOW_PROD_SEED === 'true';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || (IS_PRODUCTION ? null : 'password123');
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || (IS_PRODUCTION ? null : 'password123');

const seed = async () => {
  try {
    if (IS_PRODUCTION && !ALLOW_PROD_SEED) {
      console.error(
        [
          'Refusing to seed: NODE_ENV=production and ALLOW_PROD_SEED is not set.',
          'This script deletes and recreates every collection it seeds and creates the demo accounts, so it is off for production by default.',
          'To seed this database on purpose, run it again with ALLOW_PROD_SEED=true, plus SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD.',
        ].join('\n')
      );
      process.exit(1);
    }

    if (!ADMIN_PASSWORD || !DEMO_PASSWORD) {
      console.error(
        'Refusing to seed in production without SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD environment variables.'
      );
      process.exit(1);
    }

    if (!IS_PRODUCTION) {
      console.warn('Seeding with development demo credentials. Do not use these accounts in production.');
    }

    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/alm_platform');
    console.log('Connected to MongoDB for seeding...');

    // Clear existing data
    await Promise.all([
      User.deleteMany(),
      EducationalStage.deleteMany(),
      Grade.deleteMany(),
      Course.deleteMany(),
      TeacherProfile.deleteMany(),
      StudentProfile.deleteMany(),
      TeacherApplication.deleteMany(),
      PricingRule.deleteMany(),
      Availability.deleteMany(),
      Booking.deleteMany(),
      LiveSession.deleteMany(),
      TeacherWallet.deleteMany(),
      FinancialTransaction.deleteMany(),
      Payout.deleteMany(),
      Review.deleteMany(),
      Notification.deleteMany(),
      PlatformSettings.deleteMany(),
      AuditLog.deleteMany(),
    ]);

    console.log('Existing collections cleared.');

    // 1. Platform Settings
    await PlatformSettings.create({
      platformName: {
        ar: 'منصة عِلم للدروس الخصوصية المباشرة',
        en: 'Alm Live Tutoring Platform',
      },
      defaultCommissionRate: 20,
      currency: 'SAR',
      contactEmail: 'support@almplatform.com',
      contactPhone: '+966500112233',
      allowAutoConfirmBooking: true,
      maxBookingAdvanceDays: 30,
    });

    // 2. Authentic Saudi Educational Stages
    const primaryStage = await EducationalStage.create({
      name: { ar: 'المرحلة الابتدائية', en: 'Primary Stage' },
      code: 'PRIMARY',
      order: 1,
      isActive: true,
      description: { ar: 'الصفوف من الأول إلى السادس الابتدائي - المناهج السعودية', en: 'Grades 1 to 6 - Saudi Curriculum' },
    });

    const intermediateStage = await EducationalStage.create({
      name: { ar: 'المرحلة المتوسطة', en: 'Intermediate Stage' },
      code: 'INTERMEDIATE',
      order: 2,
      isActive: true,
      description: { ar: 'الصفوف من الأول إلى الثالث متوسط - المناهج السعودية', en: 'Grades 7 to 9 - Saudi Curriculum' },
    });

    const secondaryStage = await EducationalStage.create({
      name: { ar: 'المرحلة الثانوية (مسارات)', en: 'Secondary Stage (Tracks)' },
      code: 'SECONDARY',
      order: 3,
      isActive: true,
      description: { ar: 'السنة الأولى المشتركة ومسارات التخصص - المناهج السعودية', en: 'Grades 10 to 12 - Saudi Tracks Curriculum' },
    });

    const qiyasStage = await EducationalStage.create({
      name: { ar: 'اختبارات قياس والقبول', en: 'Qiyas & Standardized Tests' },
      code: 'QIYAS',
      order: 4,
      isActive: true,
      description: { ar: 'القدرات العامة، التحصيلي العلمي والأدبي، والرخصة المهنية', en: 'GAT, Tahsili & Professional License' },
    });

    // 3. Authentic Saudi Courses formatted as requested: [المادة] [الصف]
    // Intermediate courses
    const intermediateCoursesData = [
      { nameAr: 'فقه أول متوسط', nameEn: 'Fiqh - 1st Intermediate', code: 'FIQH-M1', icon: 'BookOpen' },
      { nameAr: 'فقه ثاني متوسط', nameEn: 'Fiqh - 2nd Intermediate', code: 'FIQH-M2', icon: 'BookOpen' },
      { nameAr: 'فقه ثالث متوسط', nameEn: 'Fiqh - 3rd Intermediate', code: 'FIQH-M3', icon: 'BookOpen' },
      { nameAr: 'توحيد أول متوسط', nameEn: 'Tawhid - 1st Intermediate', code: 'TAWHID-M1', icon: 'BookOpen' },
      { nameAr: 'توحيد ثاني متوسط', nameEn: 'Tawhid - 2nd Intermediate', code: 'TAWHID-M2', icon: 'BookOpen' },
      { nameAr: 'توحيد ثالث متوسط', nameEn: 'Tawhid - 3rd Intermediate', code: 'TAWHID-M3', icon: 'BookOpen' },
      { nameAr: 'حديث أول متوسط', nameEn: 'Hadith - 1st Intermediate', code: 'HADITH-M1', icon: 'BookOpen' },
      { nameAr: 'حديث ثاني متوسط', nameEn: 'Hadith - 2nd Intermediate', code: 'HADITH-M2', icon: 'BookOpen' },
      { nameAr: 'حديث ثالث متوسط', nameEn: 'Hadith - 3rd Intermediate', code: 'HADITH-M3', icon: 'BookOpen' },
      { nameAr: 'تفسير أول متوسط', nameEn: 'Tafsir - 1st Intermediate', code: 'TAFSIR-M1', icon: 'BookOpen' },
      { nameAr: 'رياضيات أول متوسط', nameEn: 'Mathematics - 1st Intermediate', code: 'MATH-M1', icon: 'Calculator' },
      { nameAr: 'رياضيات ثاني متوسط', nameEn: 'Mathematics - 2nd Intermediate', code: 'MATH-M2', icon: 'Calculator' },
      { nameAr: 'رياضيات ثالث متوسط', nameEn: 'Mathematics - 3rd Intermediate', code: 'MATH-M3', icon: 'Calculator' },
      { nameAr: 'علوم أول متوسط', nameEn: 'Science - 1st Intermediate', code: 'SCI-M1', icon: 'Atom' },
      { nameAr: 'علوم ثاني متوسط', nameEn: 'Science - 2nd Intermediate', code: 'SCI-M2', icon: 'Atom' },
      { nameAr: 'علوم ثالث متوسط', nameEn: 'Science - 3rd Intermediate', code: 'SCI-M3', icon: 'Atom' },
      { nameAr: 'لغتي الخالدة أول متوسط', nameEn: 'Arabic - 1st Intermediate', code: 'ARABIC-M1', icon: 'BookOpen' },
      { nameAr: 'لغتي الخالدة ثاني متوسط', nameEn: 'Arabic - 2nd Intermediate', code: 'ARABIC-M2', icon: 'BookOpen' },
      { nameAr: 'لغتي الخالدة ثالث متوسط', nameEn: 'Arabic - 3rd Intermediate', code: 'ARABIC-M3', icon: 'BookOpen' },
      { nameAr: 'لغة إنجليزية أول متوسط', nameEn: 'English - 1st Intermediate', code: 'ENG-M1', icon: 'Languages' },
      { nameAr: 'لغة إنجليزية ثاني متوسط', nameEn: 'English - 2nd Intermediate', code: 'ENG-M2', icon: 'Languages' },
      { nameAr: 'لغة إنجليزية ثالث متوسط', nameEn: 'English - 3rd Intermediate', code: 'ENG-M3', icon: 'Languages' },
      { nameAr: 'اجتماعيات أول متوسط', nameEn: 'Social Studies - 1st Intermediate', code: 'SOC-M1', icon: 'Compass' },
      { nameAr: 'مهارات رقمية أول متوسط', nameEn: 'Digital Skills - 1st Intermediate', code: 'DIGI-M1', icon: 'Laptop' },
      { nameAr: 'تفكير ناقد ثالث متوسط', nameEn: 'Critical Thinking - 3rd Intermediate', code: 'THINK-M3', icon: 'Brain' },
    ];

    const intermediateCourses = [];
    for (const item of intermediateCoursesData) {
      const c = await Course.create({
        stageId: intermediateStage._id,
        name: { ar: item.nameAr, en: item.nameEn },
        code: item.code,
        icon: item.icon,
        description: { ar: `منهج ${item.nameAr} المعتمد من وزارة التعليم بالمملكة العربية السعودية`, en: `Saudi curriculum course: ${item.nameEn}` },
      });
      intermediateCourses.push(c);
    }

    // Primary Courses
    const primaryCoursesData = [
      { nameAr: 'رياضيات أول ابتدائي', nameEn: 'Math - 1st Primary', code: 'MATH-P1', icon: 'Calculator' },
      { nameAr: 'رياضيات ثاني ابتدائي', nameEn: 'Math - 2nd Primary', code: 'MATH-P2', icon: 'Calculator' },
      { nameAr: 'رياضيات ثالث ابتدائي', nameEn: 'Math - 3rd Primary', code: 'MATH-P3', icon: 'Calculator' },
      { nameAr: 'رياضيات رابع ابتدائي', nameEn: 'Math - 4th Primary', code: 'MATH-P4', icon: 'Calculator' },
      { nameAr: 'رياضيات خامس ابتدائي', nameEn: 'Math - 5th Primary', code: 'MATH-P5', icon: 'Calculator' },
      { nameAr: 'رياضيات سادس ابتدائي', nameEn: 'Math - 6th Primary', code: 'MATH-P6', icon: 'Calculator' },
      { nameAr: 'علوم أول ابتدائي', nameEn: 'Science - 1st Primary', code: 'SCI-P1', icon: 'Atom' },
      { nameAr: 'علوم رابع ابتدائي', nameEn: 'Science - 4th Primary', code: 'SCI-P4', icon: 'Atom' },
      { nameAr: 'علوم سادس ابتدائي', nameEn: 'Science - 6th Primary', code: 'SCI-P6', icon: 'Atom' },
      { nameAr: 'لغتي أول ابتدائي (تأسيس قراءة وكتابة)', nameEn: 'Arabic - 1st Primary Foundation', code: 'AR-P1', icon: 'BookOpen' },
      { nameAr: 'لغتي رابع ابتدائي', nameEn: 'Arabic - 4th Primary', code: 'AR-P4', icon: 'BookOpen' },
      { nameAr: 'لغتي سادس ابتدائي', nameEn: 'Arabic - 6th Primary', code: 'AR-P6', icon: 'BookOpen' },
      { nameAr: 'دراسات إسلامية أول ابتدائي', nameEn: 'Islamic Studies - 1st Primary', code: 'ISL-P1', icon: 'BookOpen' },
      { nameAr: 'دراسات إسلامية سادس ابتدائي', nameEn: 'Islamic Studies - 6th Primary', code: 'ISL-P6', icon: 'BookOpen' },
      { nameAr: 'لغة إنجليزية رابع ابتدائي', nameEn: 'English - 4th Primary', code: 'ENG-P4', icon: 'Languages' },
      { nameAr: 'لغة إنجليزية سادس ابتدائي', nameEn: 'English - 6th Primary', code: 'ENG-P6', icon: 'Languages' },
      { nameAr: 'مهارات رقمية رابع ابتدائي', nameEn: 'Digital Skills - 4th Primary', code: 'DIG-P4', icon: 'Laptop' },
    ];

    const primaryCourses = [];
    for (const item of primaryCoursesData) {
      const c = await Course.create({
        stageId: primaryStage._id,
        name: { ar: item.nameAr, en: item.nameEn },
        code: item.code,
        icon: item.icon,
        description: { ar: `منهج ${item.nameAr} المعتمد من وزارة التعليم`, en: `Saudi curriculum course: ${item.nameEn}` },
      });
      primaryCourses.push(c);
    }

    // Secondary Courses (مسارات)
    const secondaryCoursesData = [
      { nameAr: 'رياضيات 1 أول ثانوي', nameEn: 'Mathematics 1 - 1st Secondary', code: 'MATH-S1', icon: 'Calculator' },
      { nameAr: 'رياضيات 2 ثاني ثانوي', nameEn: 'Mathematics 2 - 2nd Secondary', code: 'MATH-S2', icon: 'Calculator' },
      { nameAr: 'رياضيات 3 ثالث ثانوي', nameEn: 'Mathematics 3 - 3rd Secondary', code: 'MATH-S3', icon: 'Calculator' },
      { nameAr: 'فيزياء 1 أول ثانوي', nameEn: 'Physics 1 - 1st Secondary', code: 'PHYS-S1', icon: 'Atom' },
      { nameAr: 'فيزياء 2 ثاني ثانوي', nameEn: 'Physics 2 - 2nd Secondary', code: 'PHYS-S2', icon: 'Atom' },
      { nameAr: 'فيزياء 3 ثالث ثانوي', nameEn: 'Physics 3 - 3rd Secondary', code: 'PHYS-S3', icon: 'Atom' },
      { nameAr: 'كيمياء 1 أول ثانوي', nameEn: 'Chemistry 1 - 1st Secondary', code: 'CHEM-S1', icon: 'FlaskConical' },
      { nameAr: 'كيمياء 2 ثاني ثانوي', nameEn: 'Chemistry 2 - 2nd Secondary', code: 'CHEM-S2', icon: 'FlaskConical' },
      { nameAr: 'كيمياء 3 ثالث ثانوي', nameEn: 'Chemistry 3 - 3rd Secondary', code: 'CHEM-S3', icon: 'FlaskConical' },
      { nameAr: 'أحياء 1 أول ثانوي', nameEn: 'Biology 1 - 1st Secondary', code: 'BIO-S1', icon: 'Dna' },
      { nameAr: 'أحياء 2 ثاني ثانوي', nameEn: 'Biology 2 - 2nd Secondary', code: 'BIO-S2', icon: 'Dna' },
      { nameAr: 'أحياء 3 ثالث ثانوي', nameEn: 'Biology 3 - 3rd Secondary', code: 'BIO-S3', icon: 'Dna' },
      { nameAr: 'لغة إنجليزية 1 أول ثانوي', nameEn: 'English 1 - 1st Secondary', code: 'ENG-S1', icon: 'Languages' },
      { nameAr: 'لغة إنجليزية 2 ثاني ثانوي', nameEn: 'English 2 - 2nd Secondary', code: 'ENG-S2', icon: 'Languages' },
      { nameAr: 'تقنية رقمية 1 أول ثانوي', nameEn: 'Digital Tech 1 - 1st Secondary', code: 'DIGI-S1', icon: 'Laptop' },
      { nameAr: 'علم البيانات ثاني ثانوي', nameEn: 'Data Science - 2nd Secondary', code: 'DATA-S2', icon: 'Cpu' },
      { nameAr: 'ذكاء اصطناعي ثالث ثانوي', nameEn: 'AI - 3rd Secondary', code: 'AI-S3', icon: 'Brain' },
      { nameAr: 'علم البيئة أول ثانوي', nameEn: 'Ecology - 1st Secondary', code: 'ECOL-S1', icon: 'Leaf' },
      { nameAr: 'علوم الأرض والفضاء ثاني ثانوي', nameEn: 'Earth & Space Science - 2nd Secondary', code: 'SPACE-S2', icon: 'Globe' },
      { nameAr: 'كفايات لغوية 1 أول ثانوي', nameEn: 'Linguistic Competencies 1', code: 'KAF-S1', icon: 'BookOpen' },
    ];

    const secondaryCourses = [];
    for (const item of secondaryCoursesData) {
      const c = await Course.create({
        stageId: secondaryStage._id,
        name: { ar: item.nameAr, en: item.nameEn },
        code: item.code,
        icon: item.icon,
        description: { ar: `منهج ${item.nameAr} - نظام المسارات السعودي`, en: `Saudi Tracks Course: ${item.nameEn}` },
      });
      secondaryCourses.push(c);
    }

    // Qiyas Courses
    const qiyasCoursesData = [
      { nameAr: 'قدرات عامة (القسم الكمي)', nameEn: 'GAT - Quantitative Section', code: 'QIYAS-QAT', icon: 'Calculator' },
      { nameAr: 'قدرات عامة (القسم اللفظي)', nameEn: 'GAT - Verbal Section', code: 'QIYAS-VERB', icon: 'BookOpen' },
      { nameAr: 'تحصيلي علمي (رياضيات وفيزياء وكيمياء وأحياء)', nameEn: 'Tahsili - Scientific Section', code: 'QIYAS-TAH-SCI', icon: 'Atom' },
      { nameAr: 'تحصيلي أدبي', nameEn: 'Tahsili - Arts Section', code: 'QIYAS-TAH-ART', icon: 'BookOpen' },
      { nameAr: 'اختبار STEP للغة الإنجليزية', nameEn: 'STEP English Test', code: 'QIYAS-STEP', icon: 'Languages' },
      { nameAr: 'الرخصة المهنية للمعلمين والمعلمات (التربوي العام)', nameEn: 'Teacher Professional License', code: 'QIYAS-LICENSE', icon: 'GraduationCap' },
    ];

    const qiyasCourses = [];
    for (const item of qiyasCoursesData) {
      const c = await Course.create({
        stageId: qiyasStage._id,
        name: { ar: item.nameAr, en: item.nameEn },
        code: item.code,
        icon: item.icon,
        description: { ar: `تدريبات مكثفة وتجميعات لاختبار ${item.nameAr}`, en: `Intensive training for ${item.nameEn}` },
      });
      qiyasCourses.push(c);
    }

    console.log(`Created ${primaryCourses.length + intermediateCourses.length + secondaryCourses.length + qiyasCourses.length} Saudi curriculum courses.`);

    // 4. Pricing Rules (STRICT: All rules are 60 minutes - 1 session)
    await PricingRule.create([
      {
        stageId: primaryStage._id,
        durationMinutes: 60,
        price: 100,
        currency: 'SAR',
        notes: 'سعر الحصة (ساعة) - المرحلة الابتدائية',
      },
      {
        stageId: intermediateStage._id,
        durationMinutes: 60,
        price: 120,
        currency: 'SAR',
        notes: 'سعر الحصة (ساعة) - المرحلة المتوسطة',
      },
      {
        stageId: secondaryStage._id,
        durationMinutes: 60,
        price: 150,
        currency: 'SAR',
        notes: 'سعر الحصة (ساعة) - المرحلة الثانوية مسارات',
      },
      {
        stageId: secondaryStage._id,
        courseId: secondaryCourses[0]._id, // رياضيات 1 أول ثانوي
        durationMinutes: 60,
        price: 160,
        currency: 'SAR',
        notes: 'سعر الحصة (ساعة) - رياضيات 1 ثانوي',
      },
      {
        stageId: secondaryStage._id,
        courseId: secondaryCourses[3]._id, // فيزياء 1 أول ثانوي
        durationMinutes: 60,
        price: 160,
        currency: 'SAR',
        notes: 'سعر الحصة (ساعة) - فيزياء 1 ثانوي',
      },
      {
        stageId: qiyasStage._id,
        durationMinutes: 60,
        price: 180,
        currency: 'SAR',
        notes: 'سعر الحصة (ساعة) - اختبارات قياس والقدرات والتحصيلي',
      },
    ]);

    // 5. Seed Users
    // Admin User
    const adminUser = await User.create({
      name: 'مدير المنصة العام',
      email: 'admin@alm.com',
      password: ADMIN_PASSWORD,
      phone: '+966500000001',
      role: 'admin',
      status: 'active',
      bio: 'إدارة العمليات والرقابة العامة على المنصة',
    });

    // Seeded teachers get a generated initials avatar (distinct colour each) so
    // the demo listing shows five different people instead of one shared photo.
    // It is a plain data-URI string in the same `avatar` field the app already
    // reads, so nothing else has to change.
    const initialsAvatar = (name, color) => {
      const words = String(name)
        .replace(/^[^\p{L}]+/u, '')
        .split(/\s+/)
        .filter((word) => word && word !== 'بن' && word !== 'بنت');
      // One clear letter from the first name: Arabic digraphs built from "بن"/"ال" read badly.
      const initials = words[0]?.[0] || 'م';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">`
        + `<rect width="160" height="160" rx="36" fill="${color}"/>`
        + `<text x="80" y="84" font-family="Tahoma, Arial, sans-serif" font-size="62" font-weight="700" `
        + `fill="#FFFFFF" text-anchor="middle" dominant-baseline="middle">${initials}</text></svg>`;
      return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
    };

    // Approved Teacher: Ahmed
    const teacherAhmed = await User.create({
      name: 'أحمد بن خالد بن عبدالعزيز المنصور',
      email: 'teacher.ahmed@alm.com',
      password: DEMO_PASSWORD,
      phone: '+966501112233',
      role: 'teacher',
      status: 'active',
      bio: 'معلم أول لمادتي الرياضيات والفيزياء، حاصل على جائزة التميز في التدريس وتقديم دورات التحصيلي والقدرات لأكثر من 8 سنوات.',
      avatar: initialsAvatar('أحمد بن خالد بن عبدالعزيز المنصور', '#7C3AED'),
    });

    await TeacherProfile.create({
      userId: teacherAhmed._id,
      quadrupleName: 'أحمد بن خالد بن عبدالعزيز المنصور',
      dateOfBirth: new Date('1988-04-12'),
      graduationYear: 2011,
      universityDegreeFile: {
        title: 'بكالوريوس الرياضيات - جامعة الملك سعود',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      coursesCertificatesFile: {
        title: 'شهادة دورة استراتيجيات حل قياس الحديثة',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      skills: ['شرح مبسط', 'حل تجميعات قياس', 'استراتيجيات الحل السريع', 'رياضيات متقدمة', 'فيزياء كهرومغناطيسية'],
      headline: 'معلم خبير في الرياضيات والفيزياء للمرحلة الثانوية والتحصيلي',
      bio: teacherAhmed.bio,
      qualifications: ['بكالوريوس رياضيات تطبيقية - جامعة الملك سعود', 'دبلوم عام في التربية', 'مدرب معتمد لاختبارات قياس'],
      experienceYears: 8,
      stages: [secondaryStage._id, intermediateStage._id, qiyasStage._id],
      courses: [
        secondaryCourses[0]._id, // رياضيات 1 أول ثانوي
        secondaryCourses[3]._id, // فيزياء 1 أول ثانوي
        intermediateCourses[10]._id, // رياضيات أول متوسط
        intermediateCourses[0]._id, // فقه أول متوسط
        qiyasCourses[0]._id, // قدرات عامة كمي
      ],
      specializations: ['رياضيات', 'فيزياء', 'تحصيلي علمي', 'قدرات عامة'],
      rating: 4.9,
      totalReviews: 18,
      totalLessonsCount: 42,
      isApproved: true,
      isProfileComplete: true,
    });

    await TeacherApplication.create({
      userId: teacherAhmed._id,
      quadrupleName: 'أحمد بن خالد بن عبدالعزيز المنصور',
      dateOfBirth: new Date('1988-04-12'),
      graduationYear: 2011,
      universityDegreeFile: {
        title: 'بكالوريوس الرياضيات - جامعة الملك سعود',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      coursesCertificatesFile: {
        title: 'شهادة دورة استراتيجيات حل قياس الحديثة',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      skills: ['شرح مبسط', 'حل تجميعات قياس', 'استراتيجيات الحل السريع'],
      stages: [secondaryStage._id, intermediateStage._id, qiyasStage._id],
      courses: [secondaryCourses[0]._id, secondaryCourses[3]._id],
      bio: teacherAhmed.bio,
      status: 'approved',
      isProfileComplete: true,
    });

    await TeacherWallet.create({
      teacherId: teacherAhmed._id,
      totalEarned: 3200,
      availableBalance: 2560,
      pendingBalance: 0,
      totalWithdrawn: 640,
      currency: 'SAR',
    });

    // Ahmed's Availability
    for (let day = 0; day <= 6; day++) {
      await Availability.create({
        teacherId: teacherAhmed._id,
        dayOfWeek: day,
        slots: [
          { startTime: '16:00', endTime: '17:00', isAvailable: true },
          { startTime: '17:30', endTime: '18:30', isAvailable: true },
          { startTime: '19:00', endTime: '20:00', isAvailable: true },
          { startTime: '20:30', endTime: '21:30', isAvailable: true },
        ],
      });
    }

    // Teacher 2: Sara (Complete Profile, Awaiting Admin Approval)
    const teacherSara = await User.create({
      name: 'سارة بنت عبدالعزيز بن صالح المقرن',
      email: 'teacher.sara@alm.com',
      password: DEMO_PASSWORD,
      phone: '+966504445566',
      role: 'teacher',
      status: 'pending',
      bio: 'معلمة لغة إنجليزية ودراسات إسلامية للمرحلة المتوسطة والثانوية، حاصلة على ماجستير في المناهج وطرق التدريس من جامعة الملك سعود.',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
    });

    await TeacherProfile.create({
      userId: teacherSara._id,
      quadrupleName: 'سارة بنت عبدالعزيز بن صالح المقرن',
      dateOfBirth: new Date('1992-09-20'),
      graduationYear: 2014,
      universityDegreeFile: {
        title: 'ماجستير المناهج وطرق التدريس - جامعة الملك سعود',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      coursesCertificatesFile: {
        title: 'دورة استراتيجيات التعليم الرقمي المتقدمة',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      skills: ['تأسيس محادثة وقواعد', 'شرح فقه وحديث', 'إعداد اختبارات دورية', 'أساليب تحفيزية'],
      headline: 'معلمة دراسات إسلامية ولغة إنجليزية للمرحلتين المتوسطة والثانوية',
      bio: teacherSara.bio,
      qualifications: ['ماجستير مناهج وطرق تدريس - جامعة الملك سعود', 'بكالوريوس لغة إنجليزية - جامعة الأميرة نورة'],
      experienceYears: 6,
      stages: [intermediateStage._id, secondaryStage._id],
      courses: [
        intermediateCourses[0]._id, // فقه أول متوسط
        intermediateCourses[1]._id, // فقه ثاني متوسط
        intermediateCourses[19]._id, // لغة إنجليزية أول متوسط
        secondaryCourses[12]._id, // لغة إنجليزية 1 أول ثانوي
      ],
      specializations: ['دراسات إسلامية', 'فقه', 'لغة إنجليزية', 'تأسيس لغات'],
      rating: 5.0,
      totalReviews: 0,
      totalLessonsCount: 0,
      isApproved: false, // NOT yet approved by Admin
      isProfileComplete: true, // Complete Profile
    });

    await TeacherApplication.create({
      userId: teacherSara._id,
      quadrupleName: 'سارة بنت عبدالعزيز بن صالح المقرن',
      dateOfBirth: new Date('1992-09-20'),
      graduationYear: 2014,
      universityDegreeFile: {
        title: 'ماجستير المناهج وطرق التدريس - جامعة الملك سعود',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      coursesCertificatesFile: {
        title: 'دورة استراتيجيات التعليم الرقمي المتقدمة',
        url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600',
      },
      skills: ['تأسيس محادثة وقواعد', 'شرح فقه وحديث', 'إعداد اختبارات دورية'],
      stages: [intermediateStage._id, secondaryStage._id],
      courses: [intermediateCourses[0]._id, intermediateCourses[1]._id, intermediateCourses[19]._id],
      bio: teacherSara.bio,
      status: 'pending',
      isProfileComplete: true,
    });

    await TeacherWallet.create({
      teacherId: teacherSara._id,
      totalEarned: 0,
      availableBalance: 0,
      pendingBalance: 0,
      totalWithdrawn: 0,
      currency: 'SAR',
    });

    // Teacher 3: Noura (Registered via Google - Incomplete Profile to test warning banner)
    const teacherNoura = await User.create({
      name: 'أ. نورة بنت سالم الغامدي (Google)',
      email: 'noura.teacher.google@gmail.com',
      googleId: 'google_oauth_noura_12345',
      authProvider: 'google',
      role: 'teacher',
      status: 'active',
      bio: '',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
    });

    await TeacherProfile.create({
      userId: teacherNoura._id,
      quadrupleName: '',
      dateOfBirth: null,
      graduationYear: null,
      skills: [],
      stages: [],
      courses: [],
      isApproved: false,
      isProfileComplete: false, // Incomplete! Shows yellow warning banner!
    });

    await TeacherApplication.create({
      userId: teacherNoura._id,
      status: 'pending',
      isProfileComplete: false,
    });

    await TeacherWallet.create({
      teacherId: teacherNoura._id,
    });

    // Student 1: Omar
    const studentOmar = await User.create({
      name: 'عمر بن سلطان السبيعي',
      email: 'student.omar@alm.com',
      password: DEMO_PASSWORD,
      phone: '+966505556677',
      role: 'student',
      status: 'active',
      bio: 'طالب في الصف الأول الثانوي - مسارات، مهتم بالتميز في مادة الرياضيات والتحضير للقدرات',
    });

    await StudentProfile.create({
      userId: studentOmar._id,
      stageId: secondaryStage._id,
      targetExams: ['قدرات عامة', 'تحصيلي'],
      learningGoals: 'الحصول على درجة 95+ في القدرات والتفوق في الرياضيات والفيزياء',
    });

    // Student 2: Faisal (via Google)
    const studentFaisal = await User.create({
      name: 'فيصل بن محمد القحطاني (Google)',
      email: 'faisal.student.google@gmail.com',
      googleId: 'google_oauth_faisal_67890',
      authProvider: 'google',
      role: 'student',
      status: 'active',
    });

    await StudentProfile.create({
      userId: studentFaisal._id,
      stageId: intermediateStage._id,
    });

    // 6. Create Completed Booking & Live Session between Ahmed and Omar
    const completedBooking = await Booking.create({
      bookingReference: 'ALM-BKG-2026-001',
      studentId: studentOmar._id,
      teacherId: teacherAhmed._id,
      stageId: secondaryStage._id,
      courseId: secondaryCourses[0]._id, // رياضيات 1 أول ثانوي
      lessonDate: new Date(),
      startTime: '16:00',
      endTime: '17:00',
      durationMinutes: 60, // 1 hour per session
      price: 160,
      teacherEarning: 128, // 80%
      platformCommissionRate: 20,
      platformCommissionAmount: 32, // 20%
      currency: 'SAR',
      status: 'completed',
      studentNotes: 'مراجعة شاملة لدرس العلاقات والدوال والتهيئة للاختبار الفصلي',
      meetingRoomId: 'alm-room-seed-math-01',
    });

    await LiveSession.create({
      bookingId: completedBooking._id,
      roomId: completedBooking.meetingRoomId,
      teacherId: teacherAhmed._id,
      studentId: studentOmar._id,
      status: 'completed',
      actualStartTime: new Date(new Date().setHours(16, 0, 0, 0)),
      actualEndTime: new Date(new Date().setHours(17, 0, 0, 0)),
      durationSeconds: 3600,
    });

    await Review.create({
      bookingId: completedBooking._id,
      studentId: studentOmar._id,
      teacherId: teacherAhmed._id,
      courseId: secondaryCourses[0]._id,
      rating: 5,
      comment: 'أستاذ أحمد من أفضل المعلمين شرحاً وتبسيطاً للمعلومة! تم فهم الدرس بالكامل وحل المسائل الصعبة بكل سهولة.',
      isVisible: true,
    });

    // 7. Create Upcoming Booking for tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const upcomingBooking = await Booking.create({
      bookingReference: 'ALM-BKG-2026-002',
      studentId: studentOmar._id,
      teacherId: teacherAhmed._id,
      stageId: secondaryStage._id,
      courseId: secondaryCourses[3]._id, // فيزياء 1 أول ثانوي
      lessonDate: tomorrow,
      startTime: '17:30',
      endTime: '18:30',
      durationMinutes: 60,
      price: 160,
      teacherEarning: 128,
      platformCommissionRate: 20,
      platformCommissionAmount: 32,
      currency: 'SAR',
      status: 'confirmed',
      studentNotes: 'شرح قوانين نيوتن وتطبيقات الحركة وقوانين الجاذبية',
      meetingRoomId: 'alm-room-seed-phys-02',
    });

    await LiveSession.create({
      bookingId: upcomingBooking._id,
      roomId: upcomingBooking.meetingRoomId,
      teacherId: teacherAhmed._id,
      studentId: studentOmar._id,
      status: 'scheduled',
    });

    // 8. Teachers and activity for the badge ladder
    // Each tier needs at least one teacher with real data behind it, so the
    // listing visibly sorts by badge: expert, top rated, trusted, rising, new.
    const createTeacher = async ({ name, email, headline, bio, isApproved, courseIds, stageIds, experienceYears, avatarColor }) => {
      const user = await User.create({
        name,
        email,
        password: DEMO_PASSWORD,
        role: 'teacher',
        status: 'active',
        bio,
        avatar: initialsAvatar(name, avatarColor),
      });

      await TeacherProfile.create({
        userId: user._id,
        quadrupleName: name,
        dateOfBirth: new Date('1990-05-20'),
        graduationYear: 2013,
        headline,
        bio,
        stages: stageIds,
        courses: courseIds,
        experienceYears,
        isApproved,
        isProfileComplete: true,
      });

      await TeacherApplication.create({
        userId: user._id,
        status: isApproved ? 'approved' : 'pending',
        quadrupleName: name,
        isProfileComplete: true,
      });

      await TeacherWallet.create({ teacherId: user._id });

      return user;
    };

    // Creates completed lessons (and optionally reviews) so the badge is earned
    // from real rows rather than a stored flag.
    const addActivity = async ({ teacher, students, lessons, ratings = [], stageId, courseId }) => {
      for (let i = 0; i < lessons; i += 1) {
        const lessonDate = new Date();
        lessonDate.setDate(lessonDate.getDate() - (i + 2));
        lessonDate.setHours(0, 0, 0, 0);

        const student = students[i % students.length];
        const startHour = 9 + (i % 10);
        const startTime = `${String(startHour).padStart(2, '0')}:00`;
        const endTime = `${String(startHour + 1).padStart(2, '0')}:00`;

        const booking = await Booking.create({
          bookingReference: `ALM-BADGE-${teacher._id.toString().slice(-6)}-${i + 1}`,
          studentId: student._id,
          teacherId: teacher._id,
          stageId,
          courseId,
          lessonDate,
          startTime,
          endTime,
          durationMinutes: 60,
          price: 160,
          teacherEarning: 128,
          platformCommissionRate: 20,
          platformCommissionAmount: 32,
          currency: 'SAR',
          status: 'completed',
          meetingRoomId: `alm-room-badge-${teacher._id.toString().slice(-6)}-${i + 1}`,
        });

        if (i < ratings.length) {
          await Review.create({
            bookingId: booking._id,
            studentId: student._id,
            teacherId: teacher._id,
            rating: ratings[i],
            comment: 'حصة منظمة وشرح واضح، استفدت منها كثيراً.',
          });
        }
      }

      const reviewCount = Math.min(ratings.length, lessons);
      if (reviewCount > 0) {
        const average = ratings.slice(0, reviewCount).reduce((sum, value) => sum + value, 0) / reviewCount;
        await TeacherProfile.findOneAndUpdate(
          { userId: teacher._id },
          { rating: Number(average.toFixed(1)), totalReviews: reviewCount }
        );
      }
    };

    const teacherKhalid = await createTeacher({
      name: 'خالد بن سعد الدوسري',
      email: 'teacher.khalid@alm.com',
      avatarColor: '#0F766E',
      experienceYears: 7,
      headline: 'معلم كيمياء للمرحلة الثانوية',
      bio: 'خبرة سبع سنوات في تدريس الكيمياء والتحضير لاختبارات التحصيلي.',
      isApproved: true,
      courseIds: [secondaryCourses[2]._id],
      stageIds: [secondaryStage._id],
    });

    const teacherMona = await createTeacher({
      name: 'منى بنت فهد العتيبي',
      email: 'teacher.mona@alm.com',
      avatarColor: '#2563EB',
      experienceYears: 2,
      headline: 'معلمة لغة إنجليزية للمرحلة المتوسطة',
      bio: 'معلمة جديدة على المنصة، متخصصة في تأسيس اللغة الإنجليزية للمتوسط.',
      isApproved: true,
      courseIds: [intermediateCourses[1]._id],
      stageIds: [intermediateStage._id],
    });

    const teacherReem = await createTeacher({
      name: 'ريم بنت ماجد الحربي',
      email: 'teacher.reem@alm.com',
      avatarColor: '#DB2777',
      experienceYears: 3,
      headline: 'معلمة أحياء للمرحلة الثانوية',
      bio: 'معتمدة حديثاً على المنصة، تبدأ رحلتها بأول الدروس هذا الشهر.',
      isApproved: true,
      courseIds: [secondaryCourses[4]._id],
      stageIds: [secondaryStage._id],
    });

    // Reem: new (approved, no completed lessons yet) - keeps the bottom of the
    // ladder visible in the listing.

    // Ahmed: expert (55 completed lessons, 15 reviews, ~4.9)
    await addActivity({
      teacher: teacherAhmed,
      students: [studentOmar, studentFaisal],
      lessons: 54,
      ratings: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4],
      stageId: secondaryStage._id,
      courseId: secondaryCourses[0]._id,
    });

    const teacherFatima = await createTeacher({
      name: 'فاطمة بنت يوسف الشهري',
      email: 'teacher.fatima@alm.com',
      avatarColor: '#C8802E',
      experienceYears: 9,
      headline: 'معلمة رياضيات للمرحلة الثانوية',
      bio: 'متخصصة في الرياضيات والتحضير لاختبارات القدرات، بتقييمات عالية من الطلاب.',
      isApproved: true,
      courseIds: [secondaryCourses[3]._id],
      stageIds: [secondaryStage._id],
    });

    // Fatima: top rated (12 completed lessons, 12 reviews, ~4.8)
    await addActivity({
      teacher: teacherFatima,
      students: [studentOmar, studentFaisal],
      lessons: 12,
      ratings: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4],
      stageId: secondaryStage._id,
      courseId: secondaryCourses[3]._id,
    });

    // Khalid: trusted (22 completed lessons, 6 reviews, ~4.2)
    await addActivity({
      teacher: teacherKhalid,
      students: [studentOmar, studentFaisal],
      lessons: 22,
      ratings: [5, 5, 4, 4, 3, 4],
      stageId: secondaryStage._id,
      courseId: secondaryCourses[2]._id,
    });

    // Mona: rising (6 completed lessons, no reviews yet)
    await addActivity({
      teacher: teacherMona,
      students: [studentOmar, studentFaisal],
      lessons: 6,
      ratings: [],
      stageId: intermediateStage._id,
      courseId: intermediateCourses[1]._id,
    });

    console.log('Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
};

seed();
