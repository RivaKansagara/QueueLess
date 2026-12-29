import mongoose from 'mongoose';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { Booking } from '../models/Booking.js';
import { BusinessRegistrationRequest } from '../models/BusinessRegistrationRequest.js';
import { BUSINESS_CATEGORIES, ensureBusinessesSeeded } from '../seed/seedBusinesses.js';
import { formatINR, getISTDateKey } from '../utils/dateTimeUtils.js';
import { computeQueueMetricsMap, computeScheduledSlots } from '../utils/queueEngine.js';
import { isValidEmail, isValidName, isValidPhone, normalizeEmail } from '../utils/validators.js';

const findBusinessByIdOrSlug = async (idOrSlug) => {
  const clean = String(idOrSlug || '').trim();
  if (!clean) return null;

  const query = mongoose.Types.ObjectId.isValid(clean)
    ? { $or: [{ _id: clean }, { slug: clean }], isActive: true, status: 'approved' }
    : { slug: clean, isActive: true, status: 'approved' };

  return Business.findOne(query);
};

const enrichBusinessWithLiveQueue = async (business, services) => {
  const todayIST = getISTDateKey();
  const activeServices = services.filter((s) => s.isActive);

  let totalQueueCount = 0;
  let primaryCurrentServing = business.defaultServingToken || `${business.tokenPrefix}-100`;
  let totalWaitWeighted = 0;

  const enrichedServices = [];

  for (const srv of activeServices) {
    const metrics = await computeQueueMetricsMap({
      businessId: business._id,
      serviceId: srv._id,
      bookingType: 'walk_in',
      dateKey: todayIST,
      defaultServingToken: primaryCurrentServing,
      durationMinutes: srv.durationMinutes,
    });

    totalQueueCount += metrics.totalWaiting;
    totalWaitWeighted += metrics.totalWaiting * srv.durationMinutes;
    if (metrics.servingDoc) {
      primaryCurrentServing = metrics.currentServing;
    }

    const estServiceWait =
      metrics.totalWaiting > 0
        ? metrics.totalWaiting * srv.durationMinutes
        : srv.durationMinutes;

    enrichedServices.push({
      id: srv.slug,
      mongoId: srv._id.toString(),
      name: srv.name,
      description: srv.description,
      desc: srv.description,
      durationMinutes: srv.durationMinutes,
      duration: `${srv.durationMinutes} min`,
      feeAmount: srv.feeAmount,
      feeType: srv.feeType,
      fee: formatINR(srv.feeAmount, srv.feeType),
      assignedCounterId: srv.assignedCounterId,
      assignedCounterName: srv.assignedCounterName,
      staffName: srv.staffName,
      slotDurationMinutes: srv.slotDurationMinutes,
      slotCapacity: srv.slotCapacity,
      activeQueueCount: metrics.totalWaiting,
      currentServing: metrics.currentServing,
      estimatedWaitMin: estServiceWait,
    });
  }

  const avgWaitMin =
    totalQueueCount > 0
      ? Math.max(5, Math.round(totalWaitWeighted / Math.max(1, activeServices.length)))
      : activeServices[0]?.durationMinutes || 10;

  return {
    id: business.slug,
    mongoId: business._id.toString(),
    slug: business.slug,
    name: business.name,
    category: business.category,
    categoryLabel: business.categoryLabel,
    tagline: business.tagline,
    rating: business.rating,
    reviewCount: business.reviewCount,
    address: business.address,
    city: business.city,
    openHours: business.openHours,
    status: business.status,
    isActive: business.isActive,
    image: business.image,
    coverImage: business.coverImage,
    adminEmail: business.contactEmail,
    ownerName: business.ownerName,
    phone: business.phone,
    tokenPrefix: business.tokenPrefix,
    currentServing: primaryCurrentServing,
    currentQueueCount: totalQueueCount,
    avgWaitMin,
    counters: (business.counters || []).map((c) => ({
      id: c.counterId,
      counterId: c.counterId,
      name: c.name,
      service: c.service,
      staff: c.staff,
      status: c.status,
    })),
    services: enrichedServices,
    features: business.features || [],
  };
};

/**
 * GET /api/businesses/categories
 */
export const listCategories = async (_req, res, next) => {
  try {
    await ensureBusinessesSeeded();
    const counts = await Business.aggregate([
      { $match: { isActive: true, status: 'approved' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id, c.count]));

    const categories = BUSINESS_CATEGORIES.map((cat) => {
      const n = countMap.get(cat.id) || 0;
      return {
        ...cat,
        activeLocations: n,
        count: `${n} ${n === 1 ? 'Active Venue' : 'Active Venues'}`,
      };
    });

    res.json({ success: true, categories });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/businesses
 */
export const listBusinesses = async (req, res, next) => {
  try {
    await ensureBusinessesSeeded();

    const { category, city, search, sort } = req.query;
    const filter = { isActive: true, status: 'approved' };

    if (category && category !== 'all') {
      filter.category = String(category).trim();
    }
    if (city && city !== 'all') {
      filter.city = { $regex: String(city).trim(), $options: 'i' };
    }

    const businesses = await Business.find(filter).sort({ rating: -1, createdAt: 1 });
    const businessIds = businesses.map((b) => b._id);
    const allServices = await Service.find({
      businessId: { $in: businessIds },
      isActive: true,
    }).sort({ createdAt: 1 });

    const servicesByBiz = new Map();
    for (const s of allServices) {
      const key = s.businessId.toString();
      if (!servicesByBiz.has(key)) servicesByBiz.set(key, []);
      servicesByBiz.get(key).push(s);
    }

    let enriched = [];
    for (const b of businesses) {
      const srvs = servicesByBiz.get(b._id.toString()) || [];
      if (srvs.length === 0) continue;
      enriched.push(await enrichBusinessWithLiveQueue(b, srvs));
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      enriched = enriched.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.tagline.toLowerCase().includes(q) ||
          b.city.toLowerCase().includes(q) ||
          b.address.toLowerCase().includes(q) ||
          b.categoryLabel.toLowerCase().includes(q) ||
          b.services.some((s) => s.name.toLowerCase().includes(q))
      );
    }

    if (sort === 'wait') {
      enriched.sort((a, b) => a.avgWaitMin - b.avgWaitMin);
    } else if (sort === 'rating') {
      enriched.sort((a, b) => b.rating - a.rating);
    } else if (sort === 'queue') {
      enriched.sort((a, b) => a.currentQueueCount - b.currentQueueCount);
    }

    const cities = Array.from(new Set(businesses.map((b) => b.city))).sort();

    res.json({
      success: true,
      businesses: enriched,
      cities,
      total: enriched.length,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/businesses/:id
 */
export const getBusinessById = async (req, res, next) => {
  try {
    await ensureBusinessesSeeded();
    const business = await findBusinessByIdOrSlug(req.params.id);

    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Active business not found.',
      });
    }

    const services = await Service.find({
      businessId: business._id,
      isActive: true,
    }).sort({ createdAt: 1 });

    const enriched = await enrichBusinessWithLiveQueue(business, services);
    res.json({ success: true, business: enriched });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/businesses/:id/services/:serviceId/slots?date=YYYY-MM-DD
 */
export const getServiceSlots = async (req, res, next) => {
  try {
    await ensureBusinessesSeeded();
    const business = await findBusinessByIdOrSlug(req.params.id);
    if (!business) {
      return res.status(404).json({ success: false, message: 'Active business not found.' });
    }

    const serviceClean = String(req.params.serviceId || '').trim();
    const serviceQuery = mongoose.Types.ObjectId.isValid(serviceClean)
      ? { businessId: business._id, $or: [{ _id: serviceClean }, { slug: serviceClean }], isActive: true }
      : { businessId: business._id, slug: serviceClean, isActive: true };

    const service = await Service.findOne(serviceQuery);
    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Active service not found for this business.',
      });
    }

    const dateKey = String(req.query.date || getISTDateKey()).trim();
    const slots = await computeScheduledSlots({ business, service, dateKey });

    res.json({
      success: true,
      dateKey,
      timezone: 'Asia/Kolkata',
      serviceId: service.slug,
      serviceName: service.name,
      feeAmount: service.feeAmount,
      feeFormatted: formatINR(service.feeAmount, service.feeType),
      slots,
    });
  } catch (err) {
    next(err);
  }
};

const REGISTRATION_CATEGORY_MAP = new Map(BUSINESS_CATEGORIES.map((c) => [c.id, c]));

/**
 * POST /api/businesses/register
 * Public business onboarding request persisted strictly as status: 'pending' in MongoDB.
 */
export const submitBusinessRegistration = async (req, res, next) => {
  try {
    const businessName = String(req.body?.businessName || '').trim();
    const businessType = String(req.body?.businessType || req.body?.category || '').trim();
    const ownerName = String(req.body?.ownerName || '').trim();
    const email = normalizeEmail(req.body?.email || '');
    const phone = String(req.body?.phone || '').trim();
    const address = String(req.body?.address || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 500);

    if (!isValidName(businessName)) {
      return res.status(400).json({
        success: false,
        message: 'Business name must be between 2 and 100 characters.',
        field: 'businessName',
      });
    }

    const catInfo = REGISTRATION_CATEGORY_MAP.get(businessType);
    if (!catInfo) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid business type.',
        field: 'businessType',
      });
    }

    if (!isValidName(ownerName)) {
      return res.status(400).json({
        success: false,
        message: 'Owner or contact person name must be between 2 and 100 characters.',
        field: 'ownerName',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid business email address.',
        field: 'email',
      });
    }

    if (!isValidPhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid mobile number.',
        field: 'phone',
      });
    }

    if (address.length < 4 || address.length > 240) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a complete business address (minimum 4 characters).',
        field: 'address',
      });
    }

    if (city.length < 2 || city.length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid city.',
        field: 'city',
      });
    }

    if (state.length < 2 || state.length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid state.',
        field: 'state',
      });
    }

    const [existingPendingOrApproved, existingBusiness] = await Promise.all([
      BusinessRegistrationRequest.findOne({
        email,
        status: { $in: ['pending', 'approved'] },
      }).select('_id status'),
      Business.findOne({ contactEmail: email }).select('_id name'),
    ]);

    if (existingBusiness) {
      return res.status(409).json({
        success: false,
        message: `A registered business (${existingBusiness.name}) already uses this email address.`,
        field: 'email',
      });
    }

    if (existingPendingOrApproved) {
      return res.status(409).json({
        success: false,
        message:
          existingPendingOrApproved.status === 'pending'
            ? 'A registration request with this email is already pending admin review.'
            : 'This business email has already been approved.',
        field: 'email',
      });
    }

    const created = await BusinessRegistrationRequest.create({
      businessName,
      businessType: catInfo.id,
      businessTypeLabel: catInfo.name || catInfo.label || catInfo.id,
      ownerName,
      email,
      phone,
      address,
      city,
      state,
      description,
      status: 'pending',
    });

    return res.status(201).json({
      success: true,
      message: 'Business registration request submitted for Admin approval.',
      request: {
        id: created._id.toString(),
        businessName: created.businessName,
        businessType: created.businessType,
        businessTypeLabel: created.businessTypeLabel,
        ownerName: created.ownerName,
        email: created.email,
        phone: created.phone,
        address: created.address,
        city: created.city,
        state: created.state,
        description: created.description,
        status: created.status,
        createdAt: created.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
};
