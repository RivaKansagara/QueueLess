import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { isValidEmail, isValidName, isValidPhone, normalizeEmail } from '../utils/validators.js';

const generateUniqueStaffCode = async () => {
  for (let i = 0; i < 8; i += 1) {
    const code = `QL-STF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const exists = await User.findOne({ staffCode: code }).select('_id');
    if (!exists) return code;
  }
  return `QL-STF-${Date.now().toString(36).toUpperCase()}`;
};

const validateAndFetchBusinessServices = async (rawServiceIds, businessId) => {
  if (rawServiceIds === undefined) {
    return { serviceIds: [], serviceMap: new Map() };
  }

  if (!Array.isArray(rawServiceIds)) {
    const err = new Error('assignedServiceIds must be an array of service IDs.');
    err.statusCode = 400;
    throw err;
  }

  const normalizedIds = [];
  const seen = new Set();

  for (const rawId of rawServiceIds) {
    const cleanId = String(rawId || '').trim();
    if (!cleanId || !mongoose.Types.ObjectId.isValid(cleanId)) {
      const err = new Error('One or more assigned service IDs are invalid.');
      err.statusCode = 400;
      throw err;
    }
    if (!seen.has(cleanId)) {
      seen.add(cleanId);
      normalizedIds.push(cleanId);
    }
  }

  if (normalizedIds.length === 0) {
    return { serviceIds: [], serviceMap: new Map() };
  }

  const services = await Service.find({
    _id: { $in: normalizedIds },
    businessId,
  }).select('_id businessId name slug durationMinutes assignedCounterId assignedCounterName isActive');

  if (services.length !== normalizedIds.length) {
    const err = new Error('One or more assigned services do not belong to your business.');
    err.statusCode = 400;
    throw err;
  }

  const serviceMap = new Map(services.map((srv) => [srv._id.toString(), srv]));
  return {
    serviceIds: normalizedIds.map((id) => new mongoose.Types.ObjectId(id)),
    serviceMap,
  };
};

const fetchServiceMapForStaffDocs = async (staffDocs) => {
  const allIds = [];
  const seen = new Set();

  for (const doc of staffDocs) {
    for (const rawId of doc.assignedServiceIds || []) {
      const idStr = rawId?._id ? rawId._id.toString() : rawId?.toString();
      if (idStr && mongoose.Types.ObjectId.isValid(idStr) && !seen.has(idStr)) {
        seen.add(idStr);
        allIds.push(idStr);
      }
    }
  }

  if (allIds.length === 0) return new Map();

  const services = await Service.find({
    _id: { $in: allIds },
  }).select('_id businessId name slug durationMinutes assignedCounterId assignedCounterName isActive');

  return new Map(services.map((srv) => [srv._id.toString(), srv]));
};

const formatStaffWithServices = (staffDoc, serviceMap, businessMap = new Map()) => {
  const safe = staffDoc.toSafeJSON();
  const bizDoc = safe.businessId ? businessMap.get(safe.businessId) : null;
  const assignedServices = (safe.assignedServiceIds || [])
    .map((id) => serviceMap.get(id))
    .filter(
      (srv) => srv && (!safe.businessId || !srv.businessId || srv.businessId.toString() === safe.businessId)
    )
    .map((srv) => ({
      id: srv._id.toString(),
      slug: srv.slug,
      name: srv.name,
      durationMinutes: srv.durationMinutes,
      assignedCounterId: srv.assignedCounterId,
      assignedCounterName: srv.assignedCounterName,
      isActive: srv.isActive,
    }));

  return {
    ...safe,
    businessName: bizDoc?.name || null,
    businessCode: bizDoc?.businessCode || null,
    assignedServices,
  };
};

const findOwnedStaffMember = async (staffId, reqUser) => {
  const cleanId = String(staffId || '').trim();
  if (!mongoose.Types.ObjectId.isValid(cleanId)) {
    const err = new Error('Invalid staff ID.');
    err.statusCode = 400;
    throw err;
  }

  const staff = await User.findOne({ _id: cleanId, role: 'staff' });
  if (!staff) {
    const err = new Error('Staff member not found.');
    err.statusCode = 404;
    throw err;
  }

  if (
    reqUser.role !== 'admin' &&
    (!staff.businessId || staff.businessId.toString() !== reqUser.businessId.toString())
  ) {
    const err = new Error('Forbidden: You can only manage staff belonging to your own business.');
    err.statusCode = 403;
    throw err;
  }

  return staff;
};

/**
 * POST /api/admin/staff
 * Create a staff member. Global 'admin' specifies target businessId; 'business_admin' uses req.user.businessId.
 */
export const createStaff = async (req, res, next) => {
  try {
    let targetBusinessId = req.user.businessId;
    if (req.user.role === 'admin') {
      const rawBizId = String(req.body?.businessId || '').trim();
      if (!rawBizId || !mongoose.Types.ObjectId.isValid(rawBizId)) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid approved business for this staff member.',
          field: 'businessId',
        });
      }
      targetBusinessId = rawBizId;
    }

    const business = await Business.findById(targetBusinessId).select('_id name businessCode status isActive');
    if (!business) {
      return res.status(404).json({
        success: false,
        message: 'Target business not found.',
        field: 'businessId',
      });
    }

    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    const phone = String(req.body?.phone || '').trim();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidName(name)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid full name (2 to 100 characters).',
        field: 'name',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
        field: 'email',
      });
    }

    if (phone && !isValidPhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid mobile number.',
        field: 'phone',
      });
    }

    if (password.trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
        field: 'password',
      });
    }

    const existingUser = await User.findOne({ email }).select('_id');
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        field: 'email',
      });
    }

    const { serviceIds, serviceMap } = await validateAndFetchBusinessServices(
      req.body?.assignedServiceIds,
      business._id
    );

    const passwordHash = await bcrypt.hash(password, 10);
    const staffCode = await generateUniqueStaffCode();

    const staff = await User.create({
      name,
      email,
      phone,
      role: 'staff',
      staffCode,
      businessId: business._id,
      assignedServiceIds: serviceIds,
      passwordHash,
      isActive: true,
      isVerified: true,
    });

    const businessMap = new Map([[business._id.toString(), business]]);

    return res.status(201).json({
      success: true,
      message: `Staff member created (${staffCode}).`,
      staff: formatStaffWithServices(staff, serviceMap, businessMap),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        field: 'email',
      });
    }
    return next(err);
  }
};

/**
 * GET /api/admin/staff
 * Global 'admin' lists staff across all businesses (or filtered by ?businessId=);
 * 'business_admin' is scoped to req.user.businessId.
 */
export const listStaff = async (req, res, next) => {
  try {
    const query = { role: 'staff' };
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

    const staffDocs = await User.find(query).sort({ createdAt: -1 });
    const serviceMap = await fetchServiceMapForStaffDocs(staffDocs);

    const bizIds = [
      ...new Set(staffDocs.map((s) => (s.businessId ? s.businessId.toString() : null)).filter(Boolean)),
    ];
    const businesses = await Business.find({ _id: { $in: bizIds } }).select('_id name businessCode');
    const businessMap = new Map(businesses.map((b) => [b._id.toString(), b]));

    return res.status(200).json({
      success: true,
      staff: staffDocs.map((doc) => formatStaffWithServices(doc, serviceMap, businessMap)),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PUT /api/admin/staff/:staffId
 * Update staff name, phone, assignedServiceIds (strictly within the staff's business), and optional password reset (admin only).
 */
export const updateStaff = async (req, res, next) => {
  try {
    if (
      Object.prototype.hasOwnProperty.call(req.body || {}, 'role') ||
      Object.prototype.hasOwnProperty.call(req.body || {}, 'businessId')
    ) {
      return res.status(403).json({
        success: false,
        message: 'Protected fields "role" and "businessId" cannot be modified.',
      });
    }

    const staff = await findOwnedStaffMember(req.params.staffId, req.user);

    if (req.body?.name !== undefined) {
      const cleanName = String(req.body.name).trim();
      if (!isValidName(cleanName)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid full name (2 to 100 characters).',
          field: 'name',
        });
      }
      staff.name = cleanName;
    }

    if (req.body?.phone !== undefined) {
      const cleanPhone = String(req.body.phone).trim();
      if (cleanPhone && !isValidPhone(cleanPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid mobile number.',
          field: 'phone',
        });
      }
      staff.phone = cleanPhone;
    }

    if (req.user.role === 'admin' && req.body?.password !== undefined && String(req.body.password).length > 0) {
      const pwd = String(req.body.password);
      if (pwd.trim().length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Temporary password must be at least 6 characters.',
          field: 'password',
        });
      }
      staff.passwordHash = await bcrypt.hash(pwd, 10);
    }

    let serviceMap;
    if (req.body?.assignedServiceIds !== undefined) {
      const validated = await validateAndFetchBusinessServices(
        req.body.assignedServiceIds,
        staff.businessId
      );
      staff.assignedServiceIds = validated.serviceIds;
      serviceMap = validated.serviceMap;
    }

    await staff.save();

    if (!serviceMap) {
      serviceMap = await fetchServiceMapForStaffDocs([staff]);
    }
    const business = staff.businessId
      ? await Business.findById(staff.businessId).select('_id name businessCode')
      : null;
    const businessMap = business ? new Map([[business._id.toString(), business]]) : new Map();

    return res.status(200).json({
      success: true,
      message: 'Staff member updated successfully.',
      staff: formatStaffWithServices(staff, serviceMap, businessMap),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/admin/staff/:staffId/status
 * Activate or deactivate a staff member.
 */
export const updateStaffStatus = async (req, res, next) => {
  try {
    if (typeof req.body?.isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid boolean isActive status.',
        field: 'isActive',
      });
    }

    const staff = await findOwnedStaffMember(req.params.staffId, req.user);
    staff.isActive = req.body.isActive;
    await staff.save();

    const serviceMap = await fetchServiceMapForStaffDocs([staff]);
    const business = staff.businessId
      ? await Business.findById(staff.businessId).select('_id name businessCode')
      : null;
    const businessMap = business ? new Map([[business._id.toString(), business]]) : new Map();

    return res.status(200).json({
      success: true,
      message: staff.isActive ? 'Staff member activated.' : 'Staff member deactivated.',
      staff: formatStaffWithServices(staff, serviceMap, businessMap),
    });
  } catch (err) {
    return next(err);
  }
};
