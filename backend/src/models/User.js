import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: ['customer', 'staff', 'admin', 'business_admin'],
      default: 'customer',
      index: true,
    },
    staffCode: {
      type: String,
      trim: true,
      default: undefined,
    },
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      default: null,
      index: true,
    },
    assignedServiceIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Service',
        },
      ],
      default: [],
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    preferences: {
      soundEnabled: { type: Boolean, default: true },
      approachingAlert: { type: Boolean, default: true },
      smsAlerts: { type: Boolean, default: true },
      emailAlerts: { type: Boolean, default: true },
      browserPush: { type: Boolean, default: true },
      volume: { type: Number, min: 0, max: 100, default: 80 },
      largeTokens: { type: Boolean, default: false },
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

userSchema.index({ businessId: 1, role: 1, assignedServiceIds: 1 });
userSchema.index({ staffCode: 1 }, { unique: true, sparse: true });

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const businessId = this.businessId?._id
    ? this.businessId._id.toString()
    : this.businessId
      ? this.businessId.toString()
      : null;

  const assignedServiceIds = Array.isArray(this.assignedServiceIds)
    ? this.assignedServiceIds.map((id) => (id?._id || id).toString())
    : [];

  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    phone: this.phone,
    address: this.address || '',
    city: this.city || '',
    preferences: {
      soundEnabled: this.preferences?.soundEnabled ?? true,
      approachingAlert: this.preferences?.approachingAlert ?? true,
      smsAlerts: this.preferences?.smsAlerts ?? true,
      emailAlerts: this.preferences?.emailAlerts ?? true,
      browserPush: this.preferences?.browserPush ?? true,
      volume: this.preferences?.volume ?? 80,
      largeTokens: this.preferences?.largeTokens ?? false,
    },
    isVerified: this.isVerified,
    role: this.role,
    staffCode: this.staffCode || null,
    businessId,
    assignedServiceIds,
    isActive: this.isActive ?? true,
    avatar: '/images/avatar-customer.jpg',
    createdAt: this.createdAt,
    lastLoginAt: this.lastLoginAt,
  };
};

export const User = mongoose.model('User', userSchema);
