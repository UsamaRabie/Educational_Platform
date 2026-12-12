import mongoose from 'mongoose';

const teacherProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    // Required onboarding fields
    quadrupleName: {
      type: String, // اسمه رباعي
      default: '',
      trim: true,
    },
    dateOfBirth: {
      type: Date, // تاريخ ميلاده
      default: null,
    },
    graduationYear: {
      type: Number, // سنة التخرج
      default: null,
    },
    universityDegreeFile: {
      title: { type: String, default: '' },
      url: { type: String, default: '' }, // ملف شهادة الجامعة
    },
    coursesCertificatesFile: {
      title: { type: String, default: '' },
      url: { type: String, default: '' }, // ملف الدورات أو الكورسات
    },
    skills: [
      {
        type: String, // المهارات الخاصة به
        trim: true,
      },
    ],
    isProfileComplete: {
      type: Boolean,
      default: false,
    },
    headline: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
    },
    qualifications: [
      {
        type: String,
      },
    ],
    experienceYears: {
      type: Number,
      default: 1,
    },
    stages: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'EducationalStage',
      },
    ],
    grades: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Grade',
      },
    ],
    courses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
      },
    ],
    specializations: [
      {
        type: String,
      },
    ],
    documents: [
      {
        title: String,
        url: String,
      },
    ],
    rating: {
      type: Number,
      default: 5.0,
      min: 1,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
    totalLessonsCount: {
      type: Number,
      default: 0,
    },
    isApproved: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const TeacherProfile = mongoose.model('TeacherProfile', teacherProfileSchema);
