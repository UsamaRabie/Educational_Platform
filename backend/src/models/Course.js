import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    stageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EducationalStage',
      required: true,
    },
    gradeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Grade',
    },
    name: {
      ar: { type: String, required: true },
      en: { type: String, required: true },
    },
    code: {
      type: String,
      trim: true,
    },
    icon: {
      type: String,
      default: 'BookOpen',
    },
    description: {
      ar: { type: String, default: '' },
      en: { type: String, default: '' },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Course = mongoose.model('Course', courseSchema);
