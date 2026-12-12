import mongoose from 'mongoose';

const platformSettingsSchema = new mongoose.Schema(
  {
    platformName: {
      ar: { type: String, default: 'منصة عِلم للدروس الخصوصية المباشرة' },
      en: { type: String, default: 'Alm Live Tutoring Platform' },
    },
    defaultCommissionRate: {
      type: Number,
      required: true,
      default: 20, // 20%
      min: 0,
      max: 100,
    },
    currency: {
      type: String,
      default: 'SAR',
    },
    contactEmail: {
      type: String,
      default: 'support@almplatform.com',
    },
    contactPhone: {
      type: String,
      default: '+966500000000',
    },
    allowAutoConfirmBooking: {
      type: Boolean,
      default: true,
    },
    maxBookingAdvanceDays: {
      type: Number,
      default: 30,
    },
  },
  {
    timestamps: true,
  }
);

export const PlatformSettings = mongoose.model('PlatformSettings', platformSettingsSchema);
