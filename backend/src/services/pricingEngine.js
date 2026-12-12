import { PricingRule } from '../models/PricingRule.js';
import { PlatformSettings } from '../models/PlatformSettings.js';

export const calculateLessonPrice = async ({ stageId, gradeId, courseId }) => {
  // Lesson duration is strictly 1 lesson = 1 hour (60 minutes)
  const durationMinutes = 60;
  let rule = null;

  if (stageId && gradeId && courseId) {
    rule = await PricingRule.findOne({
      stageId,
      gradeId,
      courseId,
      isActive: true,
    });
  }

  if (!rule && stageId && courseId) {
    rule = await PricingRule.findOne({
      stageId,
      courseId,
      isActive: true,
    });
  }

  if (!rule && stageId && gradeId) {
    rule = await PricingRule.findOne({
      stageId,
      gradeId,
      isActive: true,
    });
  }

  if (!rule && stageId) {
    rule = await PricingRule.findOne({
      stageId,
      isActive: true,
    });
  }

  // Default base price per 1-hour session if no rule is configured
  const defaultBasePrice = 140;
  const price = rule ? rule.price : defaultBasePrice;

  // Retrieve platform commission rate
  const settings = await PlatformSettings.findOne();
  const commissionRate = settings ? settings.defaultCommissionRate : 20;

  const platformCommissionAmount = Number(((price * commissionRate) / 100).toFixed(2));
  const teacherEarning = Number((price - platformCommissionAmount).toFixed(2));

  return {
    price,
    durationMinutes: 60,
    platformCommissionRate: commissionRate,
    platformCommissionAmount,
    teacherEarning,
    pricingRuleId: rule ? rule._id : null,
    currency: rule?.currency || 'SAR',
  };
};
