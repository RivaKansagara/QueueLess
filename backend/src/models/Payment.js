import mongoose from 'mongoose';

export const PAYMENT_STATUSES = [
  'created',
  'paid',
  'failed',
  'cancelled',
  'refund_required',
];

const bookingDraftSchema = new mongoose.Schema(
  {
    bookingType: {
      type: String,
      enum: ['walk_in', 'scheduled'],
      required: true,
    },
    dateKey: { type: String, required: true },
    slotId: { type: String, default: null },
    counterId: { type: String, default: '' },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true, lowercase: true },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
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
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
      index: true,
    },
    // Snapshots for receipt & history clarity
    businessName: { type: String, required: true },
    serviceName: { type: String, required: true },
    tokenCode: { type: String, default: '' },
    amountInr: {
      type: Number,
      required: true,
      min: 0,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    razorpaySignatureVerified: {
      type: Boolean,
      default: false,
    },
    paymentGateway: {
      type: String,
      enum: ['razorpay', 'demo'],
      default: 'razorpay',
      index: true,
    },
    paymentMethod: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'created',
      index: true,
    },
    failureCode: {
      type: String,
      default: '',
    },
    failureReason: {
      type: String,
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    bookingDraft: {
      type: bookingDraftSchema,
      required: true,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

// Prevent duplicate fulfillment of the same Razorpay payment ID while allowing multiple unpaid/failed attempts with null
paymentSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayPaymentId: { $type: 'string' },
    },
  }
);

export const Payment = mongoose.model('Payment', paymentSchema);
