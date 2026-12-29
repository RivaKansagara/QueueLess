import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../src/server.js';
import { Business } from '../src/models/Business.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';
import { seedDevStaff } from '../src/seed/seedStaff.js';

let server;
let baseUrl;

before(async () => {
  const testDbUri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_seed_staff_test';
  await mongoose.connect(testDbUri);

  const app = createApp();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await User.deleteMany({});
  await Service.deleteMany({});
  await Business.deleteMany({});
  await mongoose.disconnect();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Service.deleteMany({});
  await Business.deleteMany({});
});

test('Dev Staff Seed Script: enforces env validation, duplicates, business isolation & Staff login', async () => {
  const [bizA, bizB] = await Business.create([
    {
      slug: 'biz-apex-health',
      name: 'Apex Multi-Specialty Hospital',
      category: 'healthcare',
      categoryLabel: 'Healthcare',
      address: '42 Linking Road, Mumbai',
      city: 'Mumbai',
      tokenPrefix: 'QL-MED',
      isActive: true,
      status: 'approved',
    },
    {
      slug: 'biz-other-bank',
      name: 'Other Bank',
      category: 'finance',
      categoryLabel: 'Banking & Finance',
      address: '10 CG Road',
      city: 'Ahmedabad',
      tokenPrefix: 'QL-BNK',
      isActive: true,
      status: 'approved',
    },
  ]);

  const [srv1, srv2, srvForeign] = await Service.create([
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'srv-gp',
      name: 'General Physician OPD Consultation',
      durationMinutes: 12,
      feeAmount: 500,
      isActive: true,
    },
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'srv-cardio',
      name: 'Cardiology OPD Screening',
      durationMinutes: 20,
      feeAmount: 1500,
      isActive: true,
    },
    {
      businessId: bizB._id,
      businessSlug: bizB.slug,
      slug: 'srv-teller',
      name: 'Teller Desk',
      durationMinutes: 10,
      feeAmount: 0,
      isActive: true,
    },
  ]);

  // Pre-existing customer account must remain completely unaffected
  const customer = await User.create({
    name: 'Existing Customer',
    email: 'cust.existing@example.com',
    role: 'customer',
    isVerified: true,
  });

  // 1. Blocks production execution
  await assert.rejects(
    () =>
      seedDevStaff({
        env: {
          NODE_ENV: 'production',
          DEV_STAFF_NAME: 'Staff Test',
          DEV_STAFF_EMAIL: 'dev.staff@apex.test',
          DEV_STAFF_PASSWORD: 'StrongPassword@123',
        },
      }),
    /production/i
  );

  // 2. Rejects missing or weak password
  await assert.rejects(
    () =>
      seedDevStaff({
        env: {
          NODE_ENV: 'development',
          DEV_STAFF_NAME: 'Staff Test',
          DEV_STAFF_EMAIL: 'dev.staff@apex.test',
          DEV_STAFF_PASSWORD: '123',
        },
      }),
    /DEV_STAFF_PASSWORD/i
  );

  // 3. Rejects foreign service slug belonging to another business
  await assert.rejects(
    () =>
      seedDevStaff({
        env: {
          NODE_ENV: 'development',
          DEV_STAFF_NAME: 'Staff Test',
          DEV_STAFF_EMAIL: 'dev.staff@apex.test',
          DEV_STAFF_PASSWORD: 'StrongPassword@123',
          DEV_STAFF_BUSINESS_SLUG: bizA.slug,
          DEV_STAFF_SERVICE_SLUGS: `${srv1.slug},${srvForeign.slug}`,
        },
      }),
    /not active under/i
  );

  // 4. Provisions staff with valid businessId, multiple same-business services & hashed password
  const testPassword = 'TestSeedPassword@2026';
  const seeded = await seedDevStaff({
    env: {
      NODE_ENV: 'development',
      DEV_STAFF_NAME: 'Dr. Kavita Mehta',
      DEV_STAFF_EMAIL: 'kavita.staff@apex.test',
      DEV_STAFF_PASSWORD: testPassword,
      DEV_STAFF_PHONE: '+91 98765 12345',
      DEV_STAFF_BUSINESS_SLUG: bizA.slug,
      DEV_STAFF_SERVICE_SLUGS: `${srv1.slug},${srv2.slug}`,
    },
  });

  assert.equal(seeded.staff.role, 'staff');
  assert.equal(seeded.staff.isActive, true);
  assert.equal(seeded.staff.businessId, bizA._id.toString());
  assert.deepEqual(seeded.staff.assignedServiceIds, [srv1._id.toString(), srv2._id.toString()]);
  assert.equal('passwordHash' in seeded.staff, false);

  // Never created any business_admin accounts
  assert.equal(await User.countDocuments({ role: 'business_admin' }), 0);

  // Verify DB password hash matches bcryptjs
  const dbStaff = await User.findById(seeded.staff.id).select('+passwordHash');
  assert.notEqual(dbStaff.passwordHash, testPassword);
  assert.equal(await bcrypt.compare(testPassword, dbStaff.passwordHash), true);

  // 5. Prevents duplicate email accounts (both staff and existing customer email)
  await assert.rejects(
    () =>
      seedDevStaff({
        env: {
          NODE_ENV: 'development',
          DEV_STAFF_NAME: 'Duplicate Staff',
          DEV_STAFF_EMAIL: 'kavita.staff@apex.test',
          DEV_STAFF_PASSWORD: 'AnotherPassword@123',
        },
      }),
    /Duplicate email/i
  );

  await assert.rejects(
    () =>
      seedDevStaff({
        env: {
          NODE_ENV: 'development',
          DEV_STAFF_NAME: 'Overlap Customer',
          DEV_STAFF_EMAIL: customer.email,
          DEV_STAFF_PASSWORD: 'AnotherPassword@123',
        },
      }),
    /Duplicate email/i
  );

  // 6. Newly provisioned staff account authenticates via POST /api/auth/staff/login and loads /api/staff/services & /api/staff/queue
  const loginRes = await fetch(`${baseUrl}/api/auth/staff/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'kavita.staff@apex.test', password: testPassword }),
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.equal(loginData.success, true);
  assert.ok(loginData.token);
  assert.equal(loginData.user.role, 'staff');
  assert.equal('passwordHash' in loginData.user, false);

  const servicesRes = await fetch(`${baseUrl}/api/staff/services`, {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(servicesRes.status, 200);
  const servicesData = await servicesRes.json();
  assert.equal(servicesData.services.length, 2);

  const queueRes = await fetch(`${baseUrl}/api/staff/queue?serviceId=${srv1._id.toString()}`, {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(queueRes.status, 200);
});
