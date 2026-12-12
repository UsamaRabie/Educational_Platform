import mongoose from 'mongoose';

const teacherApplicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    quadrupleName: {
      type: String,
      default: '',
    },
    dateOfBirth: Date,
    graduationYear: Number,
    universityDegreeFile: {
      title: { type: String, default: '' },
      url: { type: String, default: '' },
    },
    coursesCertificatesFile: {
      title: { type: String, default: '' },
      url: { type: String, default: '' },
    },
    skills: [String],
    isProfileComplete: {
      type: Boolean,
      default: false,
    },
    qualifications: [String],
    experienceYears: {
      type: Number,
      default: 0,
    },
    specializations: [String],
    stages: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'EducationalStage',
      },
    ],
    courses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
      },
    ],
    bio: String,
    documents: [
      {
        title: String,
        url: String,
      },
    ],
    reviewDate: Date,
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    adminNotes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

export const TeacherApplication = mongoose.model('TeacherApplication', teacherApplicationSchema);
