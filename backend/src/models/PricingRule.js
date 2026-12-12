import mongoose from 'mongoose';

const pricingRuleSchema = new mongoose.Schema(
  {
    stageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EducationalStage',
      required: true,
    },
    gradeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Grade',
      default: null,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
    },
    durationMinutes: {
      type: Number,
      required: true,
      default: 60, // Fixed: 1 lesson = 1 hour
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'SAR',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

pricingRuleSchema.index({ stageId: 1, gradeId: 1, courseId: 1, isActive: 1 });

export const PricingRule = mongoose.model('PricingRule', pricingRuleSchema);
