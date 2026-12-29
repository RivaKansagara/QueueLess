import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    counterId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    service: { type: String, required: true, trim: true },
    staff: { type: String, default: 'Duty Officer', trim: true },
    status: {
      type: String,
      enum: ['open', 'break', 'closed'],
      default: 'open',
    },
  },
  { _id: false }
);

const businessSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    businessCode: {
      type: String,
      trim: true,
      default: undefined,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    category: {
      type: String,
      enum: ['healthcare', 'finance', 'salons', 'government', 'service_centers', 'other'],
      required: true,
      index: true,
    },
    categoryLabel: {
      type: String,
      required: true,
      trim: true,
    },
    tagline: {
      type: String,
      default: '',
      trim: true,
    },
    rating: {
      type: Number,
      default: 4.8,
      min: 1,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    state: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    openHours: {
      type: String,
      default: '09:00 AM – 06:00 PM IST',
    },
    openMinutes: {
      type: Number,
      default: 540, // 09:00
    },
    closeMinutes: {
      type: Number,
      default: 1080, // 18:00
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    contactEmail: {
      type: String,
      default: '',
      trim: true,
    },
    ownerName: {
      type: String,
      default: '',
      trim: true,
    },
    image: {
      type: String,
      default: '/images/office-reception.jpg',
    },
    coverImage: {
      type: String,
      default: '/images/office-reception.jpg',
    },
    tokenPrefix: {
      type: String,
      default: 'QL-TOK',
      trim: true,
    },
    defaultServingToken: {
      type: String,
      default: 'QL-100',
    },
    counters: {
      type: [counterSchema],
      default: [],
    },
    features: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['approved', 'pending', 'inactive'],
      default: 'approved',
      index: true,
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

businessSchema.index({ businessCode: 1 }, { unique: true, sparse: true });

export const Business = mongoose.model('Business', businessSchema);
