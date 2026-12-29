import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { ensureBusinessesSeeded } from './seedBusinesses.js';
import { Business } from '../models/Business.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';

export const BUSINESS_STAFF_SEED_PLAN = [
  {
    name: 'Hospital Staff',
    email: 'staff.hospital@queueless.local',
    phone: '+91 22 4890 1201',
    businessSlug: 'biz-apex-health',
    serviceSlugs: null, // All active services in Apex Multi-Specialty Hospital
  },
  {
    name: 'Hospital OPD & Cardio Staff',
    email: 'staff2.hospital@queueless.local',
    phone: '+91 22 4890 1202',
    businessSlug: 'biz-apex-health',
    serviceSlugs: ['srv-gp', 'srv-cardio'], // Partial-service Hospital Staff account
  },
  {
    name: 'Bank Staff',
    email: 'staff.bank@queueless.local',
    phone: '+91 22 4019 3301',
    businessSlug: 'biz-mercantile-bank',
    serviceSlugs: null,
  },
  {
    name: 'Salon Staff',
    email: 'staff.salon@queueless.local',
    phone: '+91 22 4901 7701',
    businessSlug: 'biz-aura-spa',
    serviceSlugs: null,
  },
  {
    name: 'Civic Kendra Staff',
    email: 'staff.civic@queueless.local',
    phone: '+91 11 2345 6601',
    businessSlug: 'biz-civic-passport',
    serviceSlugs: null,
  },
  {
    name: 'NovaTech Staff',
    email: 'staff.novatech@queueless.local',
    phone: '+91 80 4120 9901',
    businessSlug: 'biz-novatech',
    serviceSlugs: null,
  },
  {
    name: 'BioSync Labs Staff',
    email: 'staff.biosync@queueless.local',
    phone: '+91 22 4110 8801',
    businessSlug: 'biz-biosync-labs',
    serviceSlugs: null,
  },
];

/**
 * Repeatable, idempotent development-only provisioning of per-business Staff accounts.
 * Reads password strictly from environment variables (never hardcoded or logged).
 * Never creates business_admin accounts and never modifies existing customer accounts.
 */
export const seedBusinessesStaff = async ({
  env = process.env,
  plan = BUSINESS_STAFF_SEED_PLAN,
} = {}) => {
  const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase();
  if (nodeEnv === 'production') {
    throw new Error('Refusing to run development multi-business staff seed script in production.');
  }

  const rawPassword =
    typeof env.DEV_STAFF_SEED_PASSWORD === 'string' && env.DEV_STAFF_SEED_PASSWORD.length > 0
      ? env.DEV_STAFF_SEED_PASSWORD
      : typeof env.DEV_STAFF_PASSWORD === 'string'
        ? env.DEV_STAFF_PASSWORD
        : '';

  if (rawPassword.trim().length < 6) {
    throw new Error(
      'DEV_STAFF_SEED_PASSWORD (or DEV_STAFF_PASSWORD) is required and must be at least 6 characters.'
    );
  }

  const created = [];
  const skipped = [];

  for (const entry of plan) {
    const email = String(entry.email || '').trim().toLowerCase();
    const business = await Business.findOne({
      slug: entry.businessSlug,
      isActive: true,
      status: 'approved',
    });

    if (!business) {
      throw new Error(`Approved active business not found for slug "${entry.businessSlug}".`);
    }

    const activeServices = await Service.find({
      businessId: business._id,
      isActive: true,
    }).sort({ slug: 1 });

    if (activeServices.length === 0) {
      throw new Error(`No active services found under business "${business.slug}".`);
    }

    for (const srv of activeServices) {
      if (
        srv.businessId.toString() !== business._id.toString() ||
        srv.businessSlug !== business.slug
      ) {
        throw new Error(
          `Service "${srv.slug}" failed businessId/businessSlug consistency check for "${business.slug}".`
        );
      }
    }

    let selectedServices = activeServices;
    if (Array.isArray(entry.serviceSlugs) && entry.serviceSlugs.length > 0) {
      const bySlug = new Map(activeServices.map((s) => [s.slug, s]));
      const missing = entry.serviceSlugs.filter((slug) => !bySlug.has(slug));
      if (missing.length > 0) {
        throw new Error(
          `Service slug(s) not active under "${business.slug}": ${missing.join(', ')}`
        );
      }
      selectedServices = entry.serviceSlugs.map((slug) => bySlug.get(slug));
    }

    const existing = await User.findOne({ email }).select('_id role businessId');
    if (existing) {
      skipped.push({
        email,
        reason:
          existing.role === 'staff'
            ? 'Staff account already exists (preserved without duplicate)'
            : `Existing ${existing.role} account preserved untouched`,
        businessSlug: business.slug,
      });
      continue;
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const createdDoc = await User.create({
      name: entry.name,
      email,
      phone: entry.phone || '',
      role: 'staff',
      businessId: business._id,
      assignedServiceIds: selectedServices.map((s) => s._id),
      passwordHash,
      isActive: true,
      isVerified: true,
    });

    created.push({
      id: createdDoc._id.toString(),
      name: createdDoc.name,
      email: createdDoc.email,
      role: createdDoc.role,
      businessId: business._id.toString(),
      businessSlug: business.slug,
      businessName: business.name,
      assignedServices: selectedServices.map((s) => ({
        id: s._id.toString(),
        slug: s.slug,
        name: s.name,
      })),
    });
  }

  return {
    totalPlanned: plan.length,
    createdCount: created.length,
    skippedCount: skipped.length,
    created,
    skipped,
  };
};

const runCli = async () => {
  try {
    await connectDB();
    await ensureBusinessesSeeded();
    const summary = await seedBusinessesStaff({ env: process.env });
    console.log(JSON.stringify({ success: true, ...summary }, null, 2));
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Multi-business staff seed failed:', err.message);
    try {
      await mongoose.disconnect();
    } catch {}
    process.exit(1);
  }
};

const isDirectExecution =
  process.argv[1] && process.argv[1].toLowerCase().endsWith('seedbusinessesstaff.js');
if (isDirectExecution) {
  runCli();
}
