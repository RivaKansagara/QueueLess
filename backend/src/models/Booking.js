import mongoose from 'mongoose';

export const BOOKING_STATUSES = [
  'Confirmed',
  'Waiting',
  'Near Turn',
  'Serving',
  'Completed',
  'Cancelled',
  'No Show',
];

export const ACTIVE_BOOKING_STATUSES = ['Confirmed', 'Waiting', 'Near Turn', 'Serving'];

const bookingSchema = new mongoose.Schema(
  {
    bookingRef: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    tokenCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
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
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    serviceSlug: {
      type: String,
      required: true,
    },
    bookingType: {
      type: String,
      enum: ['walk_in', 'scheduled'],
      required: true,
      index: true,
    },
    // IST calendar date key: YYYY-MM-DD (Asia/Kolkata)
    dateKey: {
      type: String,
      required: true,
      index: true,
    },
    slotId: {
      type: String,
      default: null,
      index: true,
    },
    slotLabel: {
      type: String,
      default: 'Walk-in Live Queue',
    },
    slotStartAt: {
      type: Date,
      required: true,
    },
    slotEndAt: {
      type: Date,
      required: true,
    },
    counterId: {
      type: String,
      default: 'c1',
    },
    counterName: {
      type: String,
      default: 'Counter 1',
    },
    staffName: {
      type: String,
      default: 'Duty Specialist',
    },
    // Snapshots at booking time
    businessName: { type: String, required: true },
    businessCategory: { type: String, required: true },
    businessCategoryLabel: { type: String, required: true },
    serviceName: { type: String, required: true },
    durationMinutes: { type: Number, required: true, default: 15 },
    feeAmount: { type: Number, required: true, min: 0, default: 0 },
    feeType: { type: String, enum: ['fixed', 'free', 'starting_from'], default: 'fixed' },
    // Payment snapshot (backward-compatible default for free & legacy bookings)
    paymentStatus: {
      type: String,
      enum: ['not_required', 'paid', 'refunded'],
      default: 'not_required',
      index: true,
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    razorpayOrderId: {
      type: String,
      default: null,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    amountPaid: {
      type: Number,
      min: 0,
      default: 0,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    // Customer contact snapshot
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true, lowercase: true },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    // Queue lifecycle & ordering
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'Waiting',
      index: true,
    },
    queueOrder: {
      type: Number,
      required: true,
      default: 1,
    },
    postponedMinutes: {
      type: Number,
      default: 0,
    },
    // Check-in & One-Time QR validation
    checkedIn: {
      type: Boolean,
      default: false,
    },
    checkedInAt: {
      type: Date,
      default: null,
    },
    qrToken: {
      type: String,
      required: true,
    },
    qrTokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    qrNonce: {
      type: String,
      required: true,
    },
    qrUsed: {
      type: Boolean,
      default: false,
    },
    qrUsedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      default: '',
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

// Prevent duplicate token numbers within business + service + dateKey
bookingSchema.index({ businessId: 1, serviceId: 1, dateKey: 1, tokenCode: 1 }, { unique: true });

// Prevent simultaneous duplicate active booking by the same customer for the same service
bookingSchema.index(
  { customerId: 1, serviceId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_BOOKING_STATUSES },
    },
  }
);

export const Booking = mongoose.model('Booking', bookingSchema);
