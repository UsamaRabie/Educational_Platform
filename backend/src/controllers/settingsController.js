import { PlatformSettings } from '../models/PlatformSettings.js';
import { logAudit } from '../services/auditService.js';

// @desc Get platform settings
// @route GET /api/settings
export const getPlatformSettings = async (req, res, next) => {
  try {
    let settings = await PlatformSettings.findOne();
    if (!settings) {
      settings = await PlatformSettings.create({
        platformName: {
          ar: 'منصة عِلم للدروس الخصوصية المباشرة',
          en: 'Alm Live Tutoring Platform',
        },
        defaultCommissionRate: 20,
        currency: 'SAR',
      });
    }

    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    next(error);
  }
};

const ALLOWED_SETTINGS_FIELDS = [
  'platformName',
  'defaultCommissionRate',
  'currency',
  'contactEmail',
  'contactPhone',
  'allowAutoConfirmBooking',
  'maxBookingAdvanceDays',
];

// @desc Update platform settings
// @route PUT /api/settings
export const updatePlatformSettings = async (req, res, next) => {
  try {
    const updates = {};
    ALLOWED_SETTINGS_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    let settings = await PlatformSettings.findOne();
    if (!settings) {
      settings = new PlatformSettings(updates);
    } else {
      Object.assign(settings, updates);
    }

    await settings.save();

    await logAudit({
      actorId: req.user._id,
      action: 'UPDATE_PLATFORM_SETTINGS',
      targetType: 'PlatformSettings',
      targetId: settings._id,
      details: updates,
      req,
    });

    res.status(200).json({
      success: true,
      message: 'تم تحديث إعدادات المنصة بنجاح / Settings updated successfully',
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};
