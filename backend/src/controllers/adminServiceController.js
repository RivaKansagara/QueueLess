import mongoose from 'mongoose';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { User } from '../models/User.js';
import { formatINR } from '../utils/dateTimeUtils.js';

const ALLOWED_FEE_TYPES = ['fixed', 'free', 'starting_from'];

const serializeAdminService = (srv, businessDoc = null) => ({
  id: srv.slug,
  mongoId: srv._id.toString(),
  businessId: srv.businessId.toString(),
  businessSlug: srv.businessSlug,
  businessName: businessDoc?.name || null,
  businessCode: businessDoc?.businessCode || null,
  slug: srv.slug,
  name: srv.name,
  description: srv.description || '',
  durationMinutes: Number(srv.durationMinutes || 15),
  duration: `${Number(srv.durationMinutes || 15)} min`,
  feeAmount: Number(srv.feeAmount || 0),
  feeType: srv.feeType || 'fixed',
  feeFormatted: formatINR(srv.feeAmount, srv.feeType),
  isPaidService: Number(srv.feeAmount || 0) > 0 && srv.feeType !== 'free',
  assignedCounterId: srv.assignedCounterId || 'c1',
  assignedCounterName: srv.assignedCounterName || 'Counter 1',
  staffName: srv.staffName || 'Duty Specialist',
  slotDurationMinutes: Number(srv.slotDurationMinutes || 30),
  slotCapacity: Number(srv.slotCapacity || 4),
  maxDailyWalkInCapacity: Number(srv.maxDailyWalkInCapacity || 120),
  isActive: srv.isActive !== false,
  createdAt: srv.createdAt,
  updatedAt: srv.updatedAt,
});

const normalizeFeeInput = ({ rawFeeAmount, rawFeeType }) => {
  const feeType = ALLOWED_FEE_TYPES.includes(rawFeeType) ? rawFeeType : 'fixed';

  if (feeType === 'free') {
    return { feeType: 'free', feeAmount: 0 };
  }

  const parsedAmount = Number(rawFeeAmount);
  if (!Number.isFinite(parsedAmount) || parsedAmount < 0 || parsedAmount > 500000) {
    const err = new Error('Please enter a valid fee amount between ₹0 and ₹5,00,000.');
    err.statusCode = 400;
    err.field = 'feeAmount';
    throw err;
  }

  const roundedAmount = Math.round(parsedAmount * 100) / 100;
  if (roundedAmount === 0) {
    return { feeType: 'free', feeAmount: 0 };
  }

  return { feeType, feeAmount: roundedAmount };
};

const toSlug = (text) =>
  String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

/**
 * GET /api/admin/services
 * Global 'admin' may view all businesses or filter via ?businessId=;
 * 'business_admin' is strictly scoped to req.user.businessId.
 */
export const listAdminServices = async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'admin') {
      const requestedBizId = String(req.query?.businessId || '').trim();
      if (requestedBizId && requestedBizId !== 'all') {
        if (!mongoose.Types.ObjectId.isValid(requestedBizId)) {
          return res.status(400).json({ success: false, message: 'Invalid businessId filter.' });
        }
        query.businessId = requestedBizId;
      }
    } else {
      query.businessId = req.user.businessId;
    }

    const services = await Service.find(query).sort({ createdAt: -1 });
    const bizIds = [...new Set(services.map((s) => s.businessId.toString()))];
    const businesses = await Business.find({ _id: { $in: bizIds } }).select('_id name businessCode');
    const bizMap = new Map(businesses.map((b) => [b._id.toString(), b]));

    return res.status(200).json({
      success: true,
      services: services.map((srv) => serializeAdminService(srv, bizMap.get(srv.businessId.toString()))),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/admin/services
 * Create a new service desk with configurable INR fee.
 */
export const createAdminService = async (req, res, next) => {
  try {
    let targetBusinessId = req.user.businessId;
    if (req.user.role === 'admin') {
      const rawBizId = String(req.body?.businessId || '').trim();
      if (!rawBizId || !mongoose.Types.ObjectId.isValid(rawBizId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid target business.',
          field: 'businessId',
        });
      }
      targetBusinessId = rawBizId;
    }

    const business = await Business.findById(targetBusinessId);
    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Linked business not found.',
      });
    }

    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 400);
    const durationMinutes = Number(req.body?.durationMinutes || 15);

    if (name.length < 2 || name.length > 140) {
      return res.status(400).json({
        success: false,
        message: 'Service name must be between 2 and 140 characters.',
        field: 'name',
      });
    }

    if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 240) {
      return res.status(400).json({
        success: false,
        message: 'Duration must be between 1 and 240 minutes.',
        field: 'durationMinutes',
      });
    }

    const { feeType, feeAmount } = normalizeFeeInput({
      rawFeeAmount: req.body?.feeAmount ?? 0,
      rawFeeType: req.body?.feeType || (Number(req.body?.feeAmount || 0) === 0 ? 'free' : 'fixed'),
    });

    const requestedCounterId = String(req.body?.assignedCounterId || '').trim();
    const matchedCounter =
      (business.counters || []).find((c) => c.counterId === requestedCounterId) ||
      business.counters?.[0];

    const baseSlug = `srv-${toSlug(name) || 'desk'}`;
    let slug = baseSlug;
    const existingSlug = await Service.findOne({ businessId: business._id, slug }).select('_id');
    if (existingSlug) {
      slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const created = await Service.create({
      businessId: business._id,
      businessSlug: business.slug,
      slug,
      name,
      description: description || 'Configured digital queue service desk',
      durationMinutes: Math.round(durationMinutes),
      feeAmount,
      feeType,
      assignedCounterId: matchedCounter?.counterId || 'c1',
      assignedCounterName:
        String(req.body?.assignedCounterName || '').trim() ||
        matchedCounter?.name ||
        'Counter 1',
      staffName: matchedCounter?.staff || 'Duty Specialist',
      slotDurationMinutes: Math.min(
        120,
        Math.max(10, Number(req.body?.slotDurationMinutes || 30))
      ),
      slotCapacity: Math.min(50, Math.max(1, Number(req.body?.slotCapacity || 4))),
      maxDailyWalkInCapacity: Math.max(1, Number(req.body?.maxDailyWalkInCapacity || 120)),
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: 'Service created successfully.',
      service: serializeAdminService(created, business),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/admin/services/:serviceId
 * Update service fee, details, or active status strictly within req.user.businessId.
 */
export const updateAdminService = async (req, res, next) => {
  try {
    const cleanId = String(req.params.serviceId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID.',
      });
    }

    const service = await Service.findById(cleanId);
    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found.',
      });
    }

    if (req.user.role !== 'admin' && service.businessId.toString() !== req.user.businessId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only manage services belonging to your own business.',
      });
    }

    if (req.body?.name !== undefined) {
      const name = String(req.body.name || '').trim();
      if (name.length < 2 || name.length > 140) {
        return res.status(400).json({
          success: false,
          message: 'Service name must be between 2 and 140 characters.',
          field: 'name',
        });
      }
      service.name = name;
    }

    if (req.body?.description !== undefined) {
      service.description = String(req.body.description || '').trim().slice(0, 400);
    }

    if (req.body?.durationMinutes !== undefined) {
      const durationMinutes = Number(req.body.durationMinutes);
      if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 240) {
        return res.status(400).json({
          success: false,
          message: 'Duration must be between 1 and 240 minutes.',
          field: 'durationMinutes',
        });
      }
      service.durationMinutes = Math.round(durationMinutes);
    }

    if (req.body?.feeAmount !== undefined || req.body?.feeType !== undefined) {
      const rawFeeType =
        req.body?.feeType !== undefined
          ? req.body.feeType
          : Number(req.body?.feeAmount) === 0
            ? 'free'
            : service.feeType === 'free'
              ? 'fixed'
              : service.feeType;

      const rawFeeAmount =
        req.body?.feeAmount !== undefined ? req.body.feeAmount : service.feeAmount;

      const { feeType, feeAmount } = normalizeFeeInput({
        rawFeeAmount,
        rawFeeType,
      });

      service.feeType = feeType;
      service.feeAmount = feeAmount;
    }

    if (typeof req.body?.isActive === 'boolean') {
      service.isActive = req.body.isActive;
    }

    await service.save();
    const business = await Business.findById(service.businessId).select('_id name businessCode');

    return res.status(200).json({
      success: true,
      message: 'Service updated successfully.',
      service: serializeAdminService(service, business),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/admin/services/:serviceId
 * Delete a service if it has no historical bookings or payments; otherwise advise deactivation.
 */
export const deleteAdminService = async (req, res, next) => {
  try {
    const cleanId = String(req.params.serviceId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({ success: false, message: 'Invalid service ID.' });
    }

    const service = await Service.findById(cleanId);
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found.' });
    }

    if (req.user.role !== 'admin' && service.businessId.toString() !== req.user.businessId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only delete services belonging to your own business.',
      });
    }

    const [bookingRefs, paymentRefs] = await Promise.all([
      Booking.countDocuments({ serviceId: service._id }),
      Payment.countDocuments({ serviceId: service._id }),
    ]);

    if (bookingRefs > 0 || paymentRefs > 0) {
      return res.status(409).json({
        success: false,
        message:
          'This service has existing bookings or payment records. Deactivate it instead to preserve history.',
      });
    }

    await Promise.all([
      User.updateMany(
        { assignedServiceIds: service._id },
        { $pull: { assignedServiceIds: service._id } }
      ),
      Service.deleteOne({ _id: service._id }),
    ]);

    return res.status(200).json({
      success: true,
      message: `${service.name} deleted permanently.`,
      deletedServiceId: cleanId,
    });
  } catch (err) {
    return next(err);
  }
};
