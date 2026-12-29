import mongoose from 'mongoose';

const businessRegistrationRequestSchema = new mongoose.Schema(
  {
    businessName: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    businessType: {
      type: String,
      enum: ['healthcare', 'finance', 'salons', 'government', 'service_centers', 'other'],
      required: true,
      index: true,
    },
    businessTypeLabel: {
      type: String,
      required: true,
      trim: true,
    },
    ownerName: {
      type: String,
      required: [true, 'Owner/contact person name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Business address is required'],
      trim: true,
      maxlength: 240,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: 80,
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    businessCode: {
      type: String,
      default: null,
      trim: true,
    },
    approvedBusinessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      default: null,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

businessRegistrationRequestSchema.index({ email: 1, status: 1 });

export const BusinessRegistrationRequest = mongoose.model(
  'BusinessRegistrationRequest',
  businessRegistrationRequestSchema
);
