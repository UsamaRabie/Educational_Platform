import mongoose from 'mongoose';

const availabilitySlotSchema = new mongoose.Schema({
  startTime: {
    type: String, // e.g. "14:00"
    required: true,
  },
  endTime: {
    type: String, // e.g. "15:00"
    required: true,
  },
  isAvailable: {
    type: Boolean,
    default: true,
  },
});

const availabilitySchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Weekly recurring schedule by day of week: 0=Sunday, 1=Monday, ..., 6=Saturday
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },
    slots: [availabilitySlotSchema],
    // Blocked specific dates (e.g., vacations)
    blockedDates: [
      {
        type: Date,
      },
    ],
    timeZone: {
      type: String,
      default: 'Asia/Riyadh',
    },
  },
  {
    timestamps: true,
  }
);

// Exactly one schedule row per teacher per weekday.
availabilitySchema.index({ teacherId: 1, dayOfWeek: 1 }, { unique: true });

export const Availability = mongoose.model('Availability', availabilitySchema);
