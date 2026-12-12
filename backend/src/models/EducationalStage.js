import mongoose from 'mongoose';

const educationalStageSchema = new mongoose.Schema(
  {
    name: {
      ar: { type: String, required: true },
      en: { type: String, required: true },
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    order: {
      type: Number,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    description: {
      ar: { type: String, default: '' },
      en: { type: String, default: '' },
    },
  },
  {
    timestamps: true,
  }
);

export const EducationalStage = mongoose.model('EducationalStage', educationalStageSchema);
