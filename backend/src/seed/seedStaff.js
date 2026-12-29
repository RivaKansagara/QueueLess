import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { ensureBusinessesSeeded } from './seedBusinesses.js';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { isValidEmail, isValidName, isValidPhone, normalizeEmail } from '../utils/validators.js';

/**
 * Development-only helper to provision a Staff account for an existing active Business
 * and assign one or more active Services belonging strictly to that business.
 * Credentials must be passed via environment variables and are never logged.
 */
export const seedDevStaff = async ({ env = process.env } = {}) => {
  const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase();
  if (nodeEnv === 'production') {
    throw new Error('Refusing to run development staff seed script in production mode.');
  }

  const name = String(env.DEV_STAFF_NAME || '').trim();
  const email = normalizeEmail(env.DEV_STAFF_EMAIL);
  const password = typeof env.DEV_STAFF_PASSWORD === 'string' ? env.DEV_STAFF_PASSWORD : '';
  const phone = String(env.DEV_STAFF_PHONE || '').trim();
  const businessSlug = String(env.DEV_STAFF_BUSINESS_SLUG || 'biz-apex-health').trim();
  const serviceSlugsRaw = String(env.DEV_STAFF_SERVICE_SLUGS || '').trim();

  if (!isValidName(name)) {
    throw new Error('DEV_STAFF_NAME must be a valid name (2 to 100 characters).');
  }

  if (!isValidEmail(email)) {
    throw new Error('DEV_STAFF_EMAIL must be a valid email address.');
  }

  if (password.trim().length < 6) {
    throw new Error('DEV_STAFF_PASSWORD is required and must be at least 6 characters.');
  }

  if (phone && !isValidPhone(phone)) {
    throw new Error('DEV_STAFF_PHONE must be a valid phone number if provided.');
  }

  const business = await Business.findOne({ slug: businessSlug, isActive: true });
  if (!business) {
    throw new Error(`Active business not found for DEV_STAFF_BUSINESS_SLUG="${businessSlug}".`);
  }

  const businessServices = await Service.find({
    businessId: business._id,
    isActive: true,
  }).sort({ name: 1 });

  if (businessServices.length === 0) {
    throw new Error(`No active services found under business "${business.slug}".`);
  }

  // Verify businessId and businessSlug consistency on all candidate services
  for (const srv of businessServices) {
    if (
      srv.businessId.toString() !== business._id.toString() ||
      srv.businessSlug !== business.slug
    ) {
      throw new Error(
        `Service "${srv.slug}" has mismatched businessId/businessSlug relationship.`
      );
    }
  }

  let selectedServices = businessServices;
  if (serviceSlugsRaw) {
    const requestedSlugs = [
      ...new Set(
        serviceSlugsRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      ),
    ];

    const bySlug = new Map(businessServices.map((s) => [s.slug, s]));
    const missingOrForeign = requestedSlugs.filter((slug) => !bySlug.has(slug));
    if (missingOrForeign.length > 0) {
      throw new Error(
        `Requested service slug(s) not active under "${business.slug}": ${missingOrForeign.join(', ')}`
      );
    }

    selectedServices = requestedSlugs.map((slug) => bySlug.get(slug));
  }

  const existingUser = await User.findOne({ email }).select('_id role');
  if (existingUser) {
    throw new Error(
      `Duplicate email blocked: an account (${existingUser.role}) with "${email}" already exists.`
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const createdStaff = await User.create({
    name,
    email,
    phone,
    role: 'staff',
    businessId: business._id,
    assignedServiceIds: selectedServices.map((s) => s._id),
    passwordHash,
    isActive: true,
    isVerified: true,
  });

  return {
    staff: createdStaff.toSafeJSON(),
    business: {
      id: business._id.toString(),
      slug: business.slug,
      name: business.name,
    },
    assignedServices: selectedServices.map((s) => ({
      id: s._id.toString(),
      slug: s.slug,
      name: s.name,
    })),
  };
};

const runCli = async () => {
  try {
    await connectDB();
    await ensureBusinessesSeeded();
    const result = await seedDevStaff({ env: process.env });

    console.log(
      JSON.stringify(
        {
          success: true,
          message: 'Development staff account provisioned.',
          staffId: result.staff.id,
          name: result.staff.name,
          email: result.staff.email,
          role: result.staff.role,
          isActive: result.staff.isActive,
          business: result.business,
          assignedServices: result.assignedServices,
        },
        null,
        2
      )
    );
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Failed to provision development staff account:', err.message);
    try {
      await mongoose.disconnect();
    } catch {}
    process.exit(1);
  }
};

const isDirectExecution =
  process.argv[1] && process.argv[1].toLowerCase().endsWith('seedstaff.js');
if (isDirectExecution) {
  runCli();
}
