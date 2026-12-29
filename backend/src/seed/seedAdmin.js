import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { isValidEmail, isValidName, normalizeEmail } from '../utils/validators.js';

/**
 * Idempotent development seed script to create the single global QueueLess Admin account.
 * Credentials are read strictly from environment variables (never hardcoded):
 *   DEV_ADMIN_NAME, DEV_ADMIN_EMAIL, DEV_ADMIN_PASSWORD
 */
export const seedSingleAdmin = async () => {
  const name = String(process.env.DEV_ADMIN_NAME || 'QueueLess Admin').trim();
  const email = normalizeEmail(process.env.DEV_ADMIN_EMAIL || '');
  const password = String(process.env.DEV_ADMIN_PASSWORD || '');

  if (!isValidName(name)) {
    throw new Error('DEV_ADMIN_NAME must be 2 to 100 characters.');
  }
  if (!isValidEmail(email)) {
    throw new Error('DEV_ADMIN_EMAIL must be a valid email address.');
  }
  if (password.trim().length < 6) {
    throw new Error('DEV_ADMIN_PASSWORD must be at least 6 characters.');
  }

  const existing = await User.findOne({ email }).select('+passwordHash');
  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error(`Email ${email} already belongs to role "${existing.role}".`);
    }
    return { created: false, user: existing.toSafeJSON() };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await User.create({
    name,
    email,
    phone: '',
    role: 'admin',
    businessId: null,
    assignedServiceIds: [],
    passwordHash,
    isActive: true,
    isVerified: true,
  });

  return { created: true, user: created.toSafeJSON() };
};

const isDirectRun =
  process.argv[1] && process.argv[1].toLowerCase().includes('seedadmin');

if (isDirectRun) {
  connectDB()
    .then(async () => {
      const result = await seedSingleAdmin();
      console.log(
        result.created
          ? `Created single Admin account: ${result.user.email}`
          : `Admin account already exists: ${result.user.email}`
      );
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Failed to seed Admin account:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
