import { PricingRule } from '../models/PricingRule.js';
import { calculateLessonPrice } from '../services/pricingEngine.js';
import { logAudit } from '../services/auditService.js';

export const getPricingRules = async (req, res, next) => {
  try {
    const { stageId, gradeId, courseId, activeOnly } = req.query;
    const filter = {};
    if (stageId) filter.stageId = stageId;
    if (gradeId) filter.gradeId = gradeId;
    if (courseId) filter.courseId = courseId;
    if (activeOnly === 'true') filter.isActive = true;

    const rules = await PricingRule.find(filter)
      .populate('stageId')
      .populate('gradeId')
      .populate('courseId')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: rules.length, data: rules });
  } catch (error) {
    next(error);
  }
};

export const createPricingRule = async (req, res, next) => {
  try {
    const { stageId, gradeId, courseId, durationMinutes, price, currency, isActive, notes } = req.body;

    const rule = await PricingRule.create({
      stageId,
      gradeId: gradeId || null,
      courseId: courseId || null,
      durationMinutes: Number(durationMinutes) || 60,
      price: Number(price),
      currency: currency || 'SAR',
      isActive: isActive !== undefined ? isActive : true,
      notes,
    });

    await logAudit({
      actorId: req.user._id,
      action: 'CREATE_PRICING_RULE',
      targetType: 'PricingRule',
      targetId: rule._id,
      details: { stageId, durationMinutes, price },
      req,
    });

    res.status(201).json({ success: true, data: rule });
  } catch (error) {
    next(error);
  }
};

export const updatePricingRule = async (req, res, next) => {
  try {
    const rule = await PricingRule.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!rule) {
      return res.status(404).json({ success: false, message: 'Pricing rule not found' });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'UPDATE_PRICING_RULE',
      targetType: 'PricingRule',
      targetId: rule._id,
      details: req.body,
      req,
    });

    res.status(200).json({ success: true, data: rule });
  } catch (error) {
    next(error);
  }
};

export const deletePricingRule = async (req, res, next) => {
  try {
    const rule = await PricingRule.findByIdAndDelete(req.params.id);
    if (!rule) {
      return res.status(404).json({ success: false, message: 'Pricing rule not found' });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'DELETE_PRICING_RULE',
      targetType: 'PricingRule',
      targetId: req.params.id,
      details: {},
      req,
    });

    res.status(200).json({ success: true, message: 'Pricing rule deleted' });
  } catch (error) {
    next(error);
  }
};

// @desc Quote price dynamically before booking
// @route POST /api/pricing/quote
export const quotePrice = async (req, res, next) => {
  try {
    const { stageId, gradeId, courseId, durationMinutes } = req.body;
    const quote = await calculateLessonPrice({
      stageId,
      gradeId,
      courseId,
      durationMinutes: Number(durationMinutes) || 60,
    });

    res.status(200).json({ success: true, data: quote });
  } catch (error) {
    next(error);
  }
};
