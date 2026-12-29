import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    businessSlug: {
      type: String,
      required: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 240,
      default: 15,
    },
    // Numeric INR amount only (e.g., 500, 1500, 2500, or 0 for Free)
    feeAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    feeType: {
      type: String,
      enum: ['fixed', 'free', 'starting_from'],
      default: 'fixed',
    },
    assignedCounterId: {
      type: String,
      default: 'c1',
    },
    assignedCounterName: {
      type: String,
      default: 'Counter 1',
    },
    staffName: {
      type: String,
      default: 'Duty Specialist',
    },
    slotDurationMinutes: {
      type: Number,
      default: 30,
      min: 10,
      max: 120,
    },
    slotCapacity: {
      type: Number,
      default: 4,
      min: 1,
      max: 50,
    },
    maxDailyWalkInCapacity: {
      type: Number,
      default: 120,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

serviceSchema.index({ businessId: 1, slug: 1 }, { unique: true });

export const Service = mongoose.model('Service', serviceSchema);
