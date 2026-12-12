import mongoose from 'mongoose';

const gradeSchema = new mongoose.Schema(
  {
    stageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EducationalStage',
      required: true,
    },
    name: {
      ar: { type: String, required: true },
      en: { type: String, required: true },
    },
    order: {
      type: Number,
      default: 1,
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

export const Grade = mongoose.model('Grade', gradeSchema);
