import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { Booking, ACTIVE_BOOKING_STATUSES } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { BusinessRegistrationRequest } from '../models/BusinessRegistrationRequest.js';
import { BUSINESS_CATEGORIES, ensureBusinessesSeeded } from '../seed/seedBusinesses.js';
import { formatINR, formatISTDateTime, getISTDateKey } from '../utils/dateTimeUtils.js';
import { isValidEmail, isValidName, isValidPhone, normalizeEmail } from '../utils/validators.js';

const CATEGORY_MAP = new Map(BUSINESS_CATEGORIES.map((c) => [c.id, c]));

const CATEGORY_IMAGE_DEFAULTS = {
  healthcare: '/images/hospital-reception.jpg',
  finance: '/images/bank-interior.jpg',
  salons: '/images/salon-interior.jpg',
  government: '/images/office-lobby.jpg',
  service_centers: '/images/service-center.jpg',
  other: '/images/office-reception.jpg',
};

const toSlug = (text) =>
  String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

export const generateUniqueBusinessCode = async () => {
  for (let i = 0; i < 8; i += 1) {
    const code = `QL-BIZ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const exists = await Business.findOne({ businessCode: code }).select('_id');
    if (!exists) return code;
  }
  return `QL-BIZ-${Date.now().toString(36).toUpperCase()}`;
};

const resolveDisplayBusinessCode = (biz) =>
  biz.businessCode || `QL-BIZ-${String(biz.slug || biz._id).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

const serializeBusinessForAdmin = (biz, counts = {}) => ({
  id: biz._id.toString(),
  mongoId: biz._id.toString(),
  slug: biz.slug,
  businessCode: resolveDisplayBusinessCode(biz),
  name: biz.name,
  category: biz.category,
  categoryLabel: biz.categoryLabel,
  ownerName: biz.ownerName || '',
  contactEmail: biz.contactEmail || '',
  phone: biz.phone || '',
  address: biz.address || '',
  city: biz.city || '',
  state: biz.state || '',
  description: biz.description || biz.tagline || '',
  openHours: biz.openHours || '09:00 AM – 06:00 PM IST',
  status: biz.status,
  isActive: biz.isActive !== false,
  tokenPrefix: biz.tokenPrefix || 'QL',
  servicesCount: counts.servicesCount ?? 0,
  activeServicesCount: counts.activeServicesCount ?? 0,
  staffCount: counts.staffCount ?? 0,
  activeBookingsCount: counts.activeBookingsCount ?? 0,
  createdAt: biz.createdAt,
});

const serializeRegistrationRequest = (reqDoc) => ({
  id: reqDoc._id.toString(),
  businessName: reqDoc.businessName,
  businessType: reqDoc.businessType,
  businessTypeLabel: reqDoc.businessTypeLabel,
  ownerName: reqDoc.ownerName,
  email: reqDoc.email,
  phone: reqDoc.phone,
  address: reqDoc.address,
  city: reqDoc.city,
  state: reqDoc.state,
  description: reqDoc.description || '',
  status: reqDoc.status,
  businessCode: reqDoc.businessCode || null,
  approvedBusinessId: reqDoc.approvedBusinessId ? reqDoc.approvedBusinessId.toString() : null,
  rejectionReason: reqDoc.rejectionReason || '',
  reviewedAt: reqDoc.reviewedAt || null,
  reviewedAtIST: reqDoc.reviewedAt ? formatISTDateTime(reqDoc.reviewedAt) : null,
  createdAt: reqDoc.createdAt,
  createdAtIST: formatISTDateTime(reqDoc.createdAt),
});

/**
 * GET /api/admin/overview
 * Real-time platform-wide overview & analytics across all MongoDB collections for single global Admin.
 */
export const getAdminOverview = async (_req, res, next) => {
  try {
    await ensureBusinessesSeeded();
    const todayIST = getISTDateKey();

    const [
      businesses,
      services,
      staffUsers,
      requests,
      bookings,
      payments,
    ] = await Promise.all([
      Business.find({}).sort({ createdAt: -1 }),
      Service.find({}).select('businessId isActive feeAmount feeType'),
      User.find({ role: 'staff' }).select('businessId isActive'),
      BusinessRegistrationRequest.find({}).sort({ createdAt: -1 }),
      Booking.find({})
        .sort({ createdAt: -1 })
        .select('businessId businessName serviceName tokenCode customerName customerPhone status paymentStatus amountPaid bookingType dateKey slotLabel counterName bookedAtIST createdAt completedAt'),
      Payment.find({})
        .sort({ createdAt: -1 })
        .select('businessId businessName serviceName tokenCode amountInr currency status paymentGateway paymentMethod paidAt createdAt'),
    ]);

    const servicesByBiz = new Map();
    for (const s of services) {
      const k = s.businessId.toString();
      if (!servicesByBiz.has(k)) servicesByBiz.set(k, { total: 0, active: 0 });
      const cur = servicesByBiz.get(k);
      cur.total += 1;
      if (s.isActive) cur.active += 1;
    }

    const staffByBiz = new Map();
    for (const st of staffUsers) {
      if (!st.businessId) continue;
      const k = st.businessId.toString();
      staffByBiz.set(k, (staffByBiz.get(k) || 0) + 1);
    }

    const bookingByBiz = new Map();
    let todayBookings = 0;
    let waitingNow = 0;
    let servingNow = 0;
    let completedToday = 0;
    let noShowToday = 0;
    const statusTotals = new Map();

    for (const b of bookings) {
      statusTotals.set(b.status, (statusTotals.get(b.status) || 0) + 1);
      const bk = b.businessId ? b.businessId.toString() : '';
      if (bk) {
        if (!bookingByBiz.has(bk)) {
          bookingByBiz.set(bk, { total: 0, active: 0, completed: 0, waiting: 0 });
        }
        const cur = bookingByBiz.get(bk);
        cur.total += 1;
        if (ACTIVE_BOOKING_STATUSES.includes(b.status)) cur.active += 1;
        if (['Confirmed', 'Waiting', 'Near Turn'].includes(b.status)) cur.waiting += 1;
        if (b.status === 'Completed') cur.completed += 1;
      }

      if (b.dateKey === todayIST) {
        todayBookings += 1;
        if (['Confirmed', 'Waiting', 'Near Turn'].includes(b.status)) waitingNow += 1;
        if (b.status === 'Serving') servingNow += 1;
        if (b.status === 'Completed') completedToday += 1;
        if (b.status === 'No Show') noShowToday += 1;
      }
    }

    const revenueByBiz = new Map();
    const paidPayments = payments.filter((p) => p.status === 'paid');
    let totalRevenueInr = 0;
    for (const p of paidPayments) {
      const amt = Number(p.amountInr || 0);
      totalRevenueInr += amt;
      const pk = p.businessId ? p.businessId.toString() : '';
      if (pk) revenueByBiz.set(pk, (revenueByBiz.get(pk) || 0) + amt);
    }

    const categoryMap = new Map();
    for (const b of businesses) {
      categoryMap.set(b.categoryLabel, (categoryMap.get(b.categoryLabel) || 0) + 1);
    }

    const businessPerformance = businesses.map((b) => {
      const k = b._id.toString();
      const sCount = servicesByBiz.get(k) || { total: 0, active: 0 };
      const stCount = staffByBiz.get(k) || 0;
      const bkStats = bookingByBiz.get(k) || { total: 0, active: 0, completed: 0, waiting: 0 };
      const rev = revenueByBiz.get(k) || 0;
      return {
        id: k,
        businessCode: resolveDisplayBusinessCode(b),
        name: b.name,
        categoryLabel: b.categoryLabel,
        city: b.city,
        isActive: b.isActive !== false,
        servicesCount: sCount.total,
        activeServicesCount: sCount.active,
        staffCount: stCount,
        totalBookings: bkStats.total,
        activeBookings: bkStats.active,
        waitingBookings: bkStats.waiting,
        completedBookings: bkStats.completed,
        revenueInr: Math.round(rev * 100) / 100,
        revenueFormatted: formatINR(rev, 'fixed'),
      };
    });

    return res.status(200).json({
      success: true,
      dateKey: todayIST,
      stats: {
        totalBusinesses: businesses.length,
        activeBusinesses: businesses.filter((b) => b.isActive !== false && b.status === 'approved').length,
        inactiveBusinesses: businesses.filter((b) => b.isActive === false || b.status === 'inactive').length,
        pendingRequests: requests.filter((r) => r.status === 'pending').length,
        approvedRequests: requests.filter((r) => r.status === 'approved').length,
        rejectedRequests: requests.filter((r) => r.status === 'rejected').length,
        totalServices: services.length,
        activeServices: services.filter((s) => s.isActive).length,
        totalStaff: staffUsers.length,
        activeStaff: staffUsers.filter((s) => s.isActive !== false).length,
        totalBookings: bookings.length,
        todayBookings,
        waitingNow,
        servingNow,
        completedToday,
        noShowToday,
        totalPayments: payments.length,
        paidPaymentsCount: paidPayments.length,
        failedOrCancelledPaymentsCount: payments.filter((p) =>
          ['failed', 'cancelled'].includes(p.status)
        ).length,
        totalRevenueInr: Math.round(totalRevenueInr * 100) / 100,
        totalRevenueFormatted: formatINR(totalRevenueInr, 'fixed'),
      },
      bookingsByStatus: Array.from(statusTotals.entries()).map(([name, value]) => ({ name, value })),
      businessesByCategory: Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value })),
      businessPerformance,
      recentRequests: requests.slice(0, 5).map(serializeRegistrationRequest),
      recentBookings: bookings.slice(0, 8).map((b) => ({
        id: b._id.toString(),
        tokenCode: b.tokenCode,
        businessName: b.businessName,
        serviceName: b.serviceName,
        customerName: b.customerName,
        status: b.status,
        paymentStatus: b.paymentStatus,
        dateKey: b.dateKey,
        bookedAtIST: b.bookedAtIST || formatISTDateTime(b.createdAt),
      })),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/admin/business-requests?status=all|pending|approved|rejected
 */
export const listBusinessRegistrationRequests = async (req, res, next) => {
  try {
    const statusFilter = String(req.query?.status || 'all').trim().toLowerCase();
    const query = ['pending', 'approved', 'rejected'].includes(statusFilter)
      ? { status: statusFilter }
      : {};

    const docs = await BusinessRegistrationRequest.find(query).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      requests: docs.map(serializeRegistrationRequest),
      counts: {
        all: await BusinessRegistrationRequest.countDocuments({}),
        pending: await BusinessRegistrationRequest.countDocuments({ status: 'pending' }),
        approved: await BusinessRegistrationRequest.countDocuments({ status: 'approved' }),
        rejected: await BusinessRegistrationRequest.countDocuments({ status: 'rejected' }),
      },
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/admin/business-requests/:requestId/approve
 * Approves a pending BusinessRegistrationRequest, generates a unique Business ID,
 * and creates an active approved Business in MongoDB.
 */
export const approveBusinessRegistrationRequest = async (req, res, next) => {
  try {
    const cleanId = String(req.params.requestId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({ success: false, message: 'Invalid registration request ID.' });
    }

    const requestDoc = await BusinessRegistrationRequest.findById(cleanId);
    if (!requestDoc) {
      return res.status(404).json({ success: false, message: 'Business registration request not found.' });
    }

    if (requestDoc.status !== 'pending') {
      return res.status(409).json({
        success: false,
        message: `This request has already been ${requestDoc.status}.`,
      });
    }

    const existingActiveBiz = await Business.findOne({
      contactEmail: requestDoc.email,
    }).select('_id name');
    if (existingActiveBiz) {
      return res.status(409).json({
        success: false,
        message: `A business with email ${requestDoc.email} already exists (${existingActiveBiz.name}).`,
      });
    }

    const baseSlug = `biz-${toSlug(requestDoc.businessName) || 'venue'}`;
    let slug = baseSlug;
    if (await Business.findOne({ slug }).select('_id')) {
      slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const businessCode = await generateUniqueBusinessCode();
    const alphaPrefix =
      requestDoc.businessName
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase() || 'BIZ';
    const tokenPrefix = `QL-${alphaPrefix}`;
    const coverImage =
      CATEGORY_IMAGE_DEFAULTS[requestDoc.businessType] || '/images/office-reception.jpg';

    const createdBusiness = await Business.create({
      slug,
      businessCode,
      name: requestDoc.businessName,
      category: requestDoc.businessType,
      categoryLabel: requestDoc.businessTypeLabel,
      tagline: requestDoc.description || `${requestDoc.businessTypeLabel} powered by QueueLess`,
      description: requestDoc.description || '',
      address: requestDoc.address,
      city: requestDoc.city,
      state: requestDoc.state,
      phone: requestDoc.phone,
      contactEmail: requestDoc.email,
      ownerName: requestDoc.ownerName,
      openHours: String(req.body?.openHours || '').trim() || '09:00 AM – 06:00 PM IST',
      image: coverImage,
      coverImage,
      tokenPrefix,
      defaultServingToken: `${tokenPrefix}-100`,
      counters: [
        {
          counterId: 'c1',
          name: 'Counter 1',
          service: 'General Desk',
          staff: requestDoc.ownerName,
          status: 'open',
        },
      ],
      features: ['Online Token Booking', 'Live Queue Tracking', 'QR Check-in'],
      status: 'approved',
      isActive: true,
    });

    requestDoc.status = 'approved';
    requestDoc.businessCode = businessCode;
    requestDoc.approvedBusinessId = createdBusiness._id;
    requestDoc.reviewedBy = req.user._id;
    requestDoc.reviewedAt = new Date();
    await requestDoc.save();

    return res.status(200).json({
      success: true,
      message: `${createdBusiness.name} approved with Business ID ${businessCode}.`,
      request: serializeRegistrationRequest(requestDoc),
      business: serializeBusinessForAdmin(createdBusiness),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/admin/business-requests/:requestId/reject
 */
export const rejectBusinessRegistrationRequest = async (req, res, next) => {
  try {
    const cleanId = String(req.params.requestId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({ success: false, message: 'Invalid registration request ID.' });
    }

    const requestDoc = await BusinessRegistrationRequest.findById(cleanId);
    if (!requestDoc) {
      return res.status(404).json({ success: false, message: 'Business registration request not found.' });
    }

    if (requestDoc.status !== 'pending') {
      return res.status(409).json({
        success: false,
        message: `This request has already been ${requestDoc.status}.`,
      });
    }

    requestDoc.status = 'rejected';
    requestDoc.rejectionReason =
      String(req.body?.reason || req.body?.rejectionReason || '').trim().slice(0, 300) ||
      'Application did not meet onboarding criteria.';
    requestDoc.reviewedBy = req.user._id;
    requestDoc.reviewedAt = new Date();
    await requestDoc.save();

    return res.status(200).json({
      success: true,
      message: `Registration request for ${requestDoc.businessName} marked as rejected.`,
      request: serializeRegistrationRequest(requestDoc),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/admin/businesses
 * List ALL businesses (active & inactive) with live service/staff/queue counts.
 */
export const listAdminBusinesses = async (_req, res, next) => {
  try {
    await ensureBusinessesSeeded();
    const [businesses, services, staffUsers, activeBookings] = await Promise.all([
      Business.find({}).sort({ createdAt: -1 }),
      Service.find({}).select('businessId isActive'),
      User.find({ role: 'staff' }).select('businessId'),
      Booking.find({ status: { $in: ACTIVE_BOOKING_STATUSES } }).select('businessId'),
    ]);

    const serviceCountMap = new Map();
    for (const s of services) {
      const k = s.businessId.toString();
      if (!serviceCountMap.has(k)) serviceCountMap.set(k, { total: 0, active: 0 });
      serviceCountMap.get(k).total += 1;
      if (s.isActive) serviceCountMap.get(k).active += 1;
    }

    const staffCountMap = new Map();
    for (const st of staffUsers) {
      if (!st.businessId) continue;
      const k = st.businessId.toString();
      staffCountMap.set(k, (staffCountMap.get(k) || 0) + 1);
    }

    const bookingCountMap = new Map();
    for (const bk of activeBookings) {
      const k = bk.businessId.toString();
      bookingCountMap.set(k, (bookingCountMap.get(k) || 0) + 1);
    }

    const serialized = businesses.map((b) => {
      const k = b._id.toString();
      const sCounts = serviceCountMap.get(k) || { total: 0, active: 0 };
      return serializeBusinessForAdmin(b, {
        servicesCount: sCounts.total,
        activeServicesCount: sCounts.active,
        staffCount: staffCountMap.get(k) || 0,
        activeBookingsCount: bookingCountMap.get(k) || 0,
      });
    });

    return res.status(200).json({
      success: true,
      businesses: serialized,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/admin/businesses
 * Admin creates a new approved business directly with a generated unique Business ID.
 */
export const createAdminBusiness = async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || req.body?.businessType || 'other').trim();
    const ownerName = String(req.body?.ownerName || '').trim();
    const contactEmail = normalizeEmail(req.body?.contactEmail || req.body?.email || '');
    const phone = String(req.body?.phone || '').trim();
    const address = String(req.body?.address || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const description = String(req.body?.description || '').trim().slice(0, 500);
    const openHours = String(req.body?.openHours || '').trim() || '09:00 AM – 06:00 PM IST';

    if (!isValidName(name)) {
      return res.status(400).json({
        success: false,
        message: 'Business name must be between 2 and 100 characters.',
        field: 'name',
      });
    }

    const catInfo = CATEGORY_MAP.get(category);
    if (!catInfo) {
      return res.status(400).json({
        success: false,
        message: 'Please choose a valid business category.',
        field: 'category',
      });
    }

    if (!address || !city) {
      return res.status(400).json({
        success: false,
        message: 'Business address and city are required.',
      });
    }

    if (contactEmail && !isValidEmail(contactEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid contact email.',
        field: 'contactEmail',
      });
    }

    if (phone && !isValidPhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid contact phone number.',
        field: 'phone',
      });
    }

    if (contactEmail) {
      const dup = await Business.findOne({ contactEmail }).select('_id');
      if (dup) {
        return res.status(409).json({
          success: false,
          message: 'A business with this contact email already exists.',
          field: 'contactEmail',
        });
      }
    }

    const baseSlug = `biz-${toSlug(name) || 'venue'}`;
    let slug = baseSlug;
    if (await Business.findOne({ slug }).select('_id')) {
      slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const businessCode = await generateUniqueBusinessCode();
    const alphaPrefix = name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'BIZ';
    const tokenPrefix = `QL-${alphaPrefix}`;
    const coverImage = CATEGORY_IMAGE_DEFAULTS[category] || '/images/office-reception.jpg';

    const categoryLabel = catInfo.name || catInfo.label || catInfo.id;

    const created = await Business.create({
      slug,
      businessCode,
      name,
      category,
      categoryLabel,
      tagline: description || `${categoryLabel} powered by QueueLess`,
      description,
      ownerName,
      contactEmail,
      phone,
      address,
      city,
      state,
      openHours,
      image: coverImage,
      coverImage,
      tokenPrefix,
      defaultServingToken: `${tokenPrefix}-100`,
      counters: [
        {
          counterId: 'c1',
          name: 'Counter 1',
          service: 'Primary Service Desk',
          staff: ownerName || 'Duty Officer',
          status: 'open',
        },
      ],
      features: ['Online Token Booking', 'Live Queue Tracking', 'QR Check-in'],
      status: 'approved',
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: `${created.name} created with Business ID ${businessCode}.`,
      business: serializeBusinessForAdmin(created),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/admin/businesses/:businessId
 */
export const updateAdminBusiness = async (req, res, next) => {
  try {
    const cleanId = String(req.params.businessId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({ success: false, message: 'Invalid business ID.' });
    }

    const business = await Business.findById(cleanId);
    if (!business) {
      return res.status(404).json({ success: false, message: 'Business not found.' });
    }

    if (req.body?.name !== undefined) {
      const cleanName = String(req.body.name || '').trim();
      if (cleanName.length < 2 || cleanName.length > 140) {
        return res.status(400).json({
          success: false,
          message: 'Business name must be 2 to 140 characters.',
          field: 'name',
        });
      }
      business.name = cleanName;
    }

    if (req.body?.category !== undefined) {
      const catInfo = CATEGORY_MAP.get(String(req.body.category).trim());
      if (!catInfo) {
        return res.status(400).json({
          success: false,
          message: 'Invalid business category.',
          field: 'category',
        });
      }
      business.category = catInfo.id;
      business.categoryLabel = catInfo.name || catInfo.label || catInfo.id;
    }

    if (req.body?.ownerName !== undefined) {
      business.ownerName = String(req.body.ownerName || '').trim().slice(0, 100);
    }

    if (req.body?.contactEmail !== undefined) {
      const email = normalizeEmail(req.body.contactEmail);
      if (email && !isValidEmail(email)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid email address.',
          field: 'contactEmail',
        });
      }
      business.contactEmail = email;
    }

    if (req.body?.phone !== undefined) {
      const phone = String(req.body.phone || '').trim();
      if (phone && !isValidPhone(phone)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid mobile number.',
          field: 'phone',
        });
      }
      business.phone = phone;
    }

    if (req.body?.address !== undefined) {
      const addr = String(req.body.address || '').trim();
      if (!addr) {
        return res.status(400).json({ success: false, message: 'Address is required.', field: 'address' });
      }
      business.address = addr;
    }

    if (req.body?.city !== undefined) {
      const city = String(req.body.city || '').trim();
      if (!city) {
        return res.status(400).json({ success: false, message: 'City is required.', field: 'city' });
      }
      business.city = city;
    }

    if (req.body?.state !== undefined) {
      business.state = String(req.body.state || '').trim().slice(0, 80);
    }

    if (req.body?.description !== undefined) {
      business.description = String(req.body.description || '').trim().slice(0, 500);
      if (business.description) business.tagline = business.description;
    }

    if (req.body?.openHours !== undefined) {
      business.openHours = String(req.body.openHours || '').trim() || business.openHours;
    }

    if (!business.businessCode) {
      business.businessCode = await generateUniqueBusinessCode();
    }

    await business.save();

    return res.status(200).json({
      success: true,
      message: 'Business details updated.',
      business: serializeBusinessForAdmin(business),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/admin/businesses/:businessId/status
 */
export const updateAdminBusinessStatus = async (req, res, next) => {
  try {
    const cleanId = String(req.params.businessId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(cleanId)) {
      return res.status(400).json({ success: false, message: 'Invalid business ID.' });
    }

    if (typeof req.body?.isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Boolean isActive flag is required.',
      });
    }

    const business = await Business.findById(cleanId);
    if (!business) {
      return res.status(404).json({ success: false, message: 'Business not found.' });
    }

    if (!business.businessCode) {
      business.businessCode = await generateUniqueBusinessCode();
    }

    business.isActive = req.body.isActive;
    business.status = req.body.isActive ? 'approved' : 'inactive';
    await business.save();

    return res.status(200).json({
      success: true,
      message: business.isActive ? `${business.name} activated.` : `${business.name} deactivated.`,
      business: serializeBusinessForAdmin(business),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/admin/bookings?businessId=&status=&dateKey=&q=
 */
export const listAdminBookings = async (req, res, next) => {
  try {
    const query = {};
    const businessId = String(req.query?.businessId || '').trim();
    const status = String(req.query?.status || '').trim();
    const dateKey = String(req.query?.dateKey || '').trim();
    const q = String(req.query?.q || '').trim();

    if (businessId && businessId !== 'all' && mongoose.Types.ObjectId.isValid(businessId)) {
      query.businessId = businessId;
    }
    if (status && status !== 'all') {
      query.status = status;
    }
    if (dateKey) {
      query.dateKey = dateKey;
    }
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { tokenCode: regex },
        { customerName: regex },
        { businessName: regex },
        { serviceName: regex },
      ];
    }

    const docs = await Booking.find(query).sort({ createdAt: -1 }).limit(150);

    return res.status(200).json({
      success: true,
      bookings: docs.map((b) => ({
        id: b._id.toString(),
        bookingRef: b.bookingRef,
        tokenCode: b.tokenCode,
        businessId: b.businessId ? b.businessId.toString() : null,
        businessName: b.businessName,
        serviceId: b.serviceId ? b.serviceId.toString() : null,
        serviceName: b.serviceName,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        customerEmail: b.customerEmail,
        bookingType: b.bookingType,
        dateKey: b.dateKey,
        slotTime: b.slotLabel,
        counterName: b.counterName,
        status: b.status,
        paymentStatus: b.paymentStatus,
        amountPaid: Number(b.amountPaid || 0),
        amountPaidFormatted: formatINR(b.amountPaid || 0, 'fixed'),
        checkedIn: Boolean(b.checkedIn),
        bookedAtIST: b.bookedAtIST || formatISTDateTime(b.createdAt),
      })),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/admin/payments?businessId=&status=&q=
 */
export const listAdminPayments = async (req, res, next) => {
  try {
    const query = {};
    const businessId = String(req.query?.businessId || '').trim();
    const status = String(req.query?.status || '').trim();
    const q = String(req.query?.q || '').trim();

    if (businessId && businessId !== 'all' && mongoose.Types.ObjectId.isValid(businessId)) {
      query.businessId = businessId;
    }
    if (status && status !== 'all') {
      query.status = status;
    }
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { receiptNumber: regex },
        { tokenCode: regex },
        { businessName: regex },
        { serviceName: regex },
        { razorpayOrderId: regex },
        { 'bookingDraft.customerName': regex },
        { 'bookingDraft.customerEmail': regex },
      ];
    }

    const docs = await Payment.find(query)
      .sort({ createdAt: -1 })
      .limit(150)
      .populate('bookingId', 'tokenCode status');

    const payments = docs.map((p) => ({
      id: p._id.toString(),
      receiptNumber: p.receiptNumber,
      bookingId: p.bookingId?._id ? p.bookingId._id.toString() : p.bookingId ? p.bookingId.toString() : null,
      tokenCode: p.bookingId?.tokenCode || p.tokenCode || '',
      bookingStatus: p.bookingId?.status || null,
      businessId: p.businessId ? p.businessId.toString() : null,
      businessName: p.businessName,
      serviceName: p.serviceName,
      customerName: p.bookingDraft?.customerName || '',
      customerEmail: p.bookingDraft?.customerEmail || '',
      amountInr: Number(p.amountInr || 0),
      amountFormatted: formatINR(p.amountInr || 0, 'fixed'),
      currency: p.currency || 'INR',
      razorpayOrderId: p.razorpayOrderId,
      razorpayPaymentId: p.razorpayPaymentId || null,
      paymentGateway: p.paymentGateway || 'razorpay',
      paymentMethod: p.paymentMethod || '',
      status: p.status,
      paidAtIST: p.paidAt ? formatISTDateTime(p.paidAt) : null,
      createdAtIST: formatISTDateTime(p.createdAt),
    }));

    const paidList = payments.filter((p) => p.status === 'paid');
    const totalPaidInr = paidList.reduce((acc, p) => acc + p.amountInr, 0);

    return res.status(200).json({
      success: true,
      payments,
      summary: {
        totalCount: payments.length,
        paidCount: paidList.length,
        failedOrCancelledCount: payments.filter((p) => ['failed', 'cancelled'].includes(p.status)).length,
        refundRequiredCount: payments.filter((p) => p.status === 'refund_required').length,
        totalPaidInr,
        totalPaidFormatted: formatINR(totalPaidInr, 'fixed'),
      },
    });
  } catch (err) {
    return next(err);
  }
};
