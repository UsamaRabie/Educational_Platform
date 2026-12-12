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

// @desc Update platform settings
// @route PUT /api/settings
export const updatePlatformSettings = async (req, res, next) => {
  try {
    let settings = await PlatformSettings.findOne();
    if (!settings) {
      settings = new PlatformSettings(req.body);
    } else {
      Object.assign(settings, req.body);
    }

    await settings.save();

    await logAudit({
      actorId: req.user._id,
      action: 'UPDATE_PLATFORM_SETTINGS',
      targetType: 'PlatformSettings',
      targetId: settings._id,
      details: req.body,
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
