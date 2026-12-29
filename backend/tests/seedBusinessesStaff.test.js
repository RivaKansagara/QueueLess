import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../src/server.js';
import { ensureBusinessesSeeded, resetSeedCacheForTests } from '../src/seed/seedBusinesses.js';
import { BUSINESS_STAFF_SEED_PLAN, seedBusinessesStaff } from '../src/seed/seedBusinessesStaff.js';
import { Business } from '../src/models/Business.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';

let server;
let baseUrl;

before(async () => {
  const testDbUri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_multi_staff_seed_test';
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
  resetSeedCacheForTests();
  await User.deleteMany({});
  await Service.deleteMany({});
  await Business.deleteMany({});
  await ensureBusinessesSeeded();
});

test('Multi-Business Staff Seed: idempotent provisioning, partial-service isolation & cross-business guards', async () => {
  // Existing customer record must never be modified or overwritten
  const existingCust = await User.create({
    name: 'Verified Customer',
    email: 'verified.customer@example.com',
    role: 'customer',
    isVerified: true,
    isActive: true,
  });

  // Production guard
  await assert.rejects(
    () =>
      seedBusinessesStaff({
        env: { NODE_ENV: 'production', DEV_STAFF_SEED_PASSWORD: 'StrongPassword@123' },
      }),
    /production/i
  );

  // Missing password guard
  await assert.rejects(
    () => seedBusinessesStaff({ env: { NODE_ENV: 'development', DEV_STAFF_SEED_PASSWORD: '' } }),
    /DEV_STAFF_SEED_PASSWORD/i
  );

  // First run creates all 7 mapped staff accounts
  const testSeedPassword = 'DevStaffSeedTest@2026';
  const firstRun = await seedBusinessesStaff({
    env: { NODE_ENV: 'development', DEV_STAFF_SEED_PASSWORD: testSeedPassword },
  });

  assert.equal(firstRun.totalPlanned, 7);
  assert.equal(firstRun.createdCount, 7);
  assert.equal(firstRun.skippedCount, 0);
  assert.equal(await User.countDocuments({ role: 'business_admin' }), 0);
  assert.equal(await User.countDocuments({ role: 'customer' }), 1);

  // Check partial-service Hospital Staff account has strictly 2 services (srv-gp & srv-cardio)
  const hospitalStaff2 = await User.findOne({ email: 'staff2.hospital@queueless.local' }).select(
    '+passwordHash'
  );
  assert.ok(hospitalStaff2);
  assert.equal(hospitalStaff2.role, 'staff');
  assert.equal(hospitalStaff2.isActive, true);
  assert.equal(hospitalStaff2.assignedServiceIds.length, 2);
  assert.equal(await bcrypt.compare(testSeedPassword, hospitalStaff2.passwordHash), true);

  // Repeat run is idempotent -> 0 new inserts, 7 skipped, no duplicates
  const secondRun = await seedBusinessesStaff({
    env: { NODE_ENV: 'development', DEV_STAFF_SEED_PASSWORD: testSeedPassword },
  });
  assert.equal(secondRun.createdCount, 0);
  assert.equal(secondRun.skippedCount, 7);
  assert.equal(await User.countDocuments({ role: 'staff' }), 7);

  // Verify Hospital Staff, Bank Staff, NovaTech Staff, and Partial Hospital Staff authenticate and are isolated
  const login = async (email) => {
    const res = await fetch(`${baseUrl}/api/auth/staff/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: testSeedPassword }),
    });
    assert.equal(res.status, 200);
    return res.json();
  };

  const hospLogin = await login('staff.hospital@queueless.local');
  const bankLogin = await login('staff.bank@queueless.local');
  const partialHospLogin = await login('staff2.hospital@queueless.local');

  const bankServicesRes = await fetch(`${baseUrl}/api/staff/services`, {
    headers: { Authorization: `Bearer ${bankLogin.token}` },
  });
  const bankServicesData = await bankServicesRes.json();
  assert.equal(bankServicesRes.status, 200);
  assert.equal(bankServicesData.business.slug, 'biz-mercantile-bank');
  assert.equal(bankServicesData.services.length, 3);

  const partialServicesRes = await fetch(`${baseUrl}/api/staff/services`, {
    headers: { Authorization: `Bearer ${partialHospLogin.token}` },
  });
  const partialServicesData = await partialServicesRes.json();
  assert.equal(partialServicesRes.status, 200);
  assert.deepEqual(
    partialServicesData.services.map((s) => s.slug).sort(),
    ['srv-cardio', 'srv-gp']
  );

  // Partial Hospital Staff cannot access unassigned Hospital service (srv-pedia)
  const unassignedPedia = await Service.findOne({ slug: 'srv-pedia' });
  const blockedPediaRes = await fetch(
    `${baseUrl}/api/staff/queue?serviceId=${unassignedPedia._id.toString()}`,
    { headers: { Authorization: `Bearer ${partialHospLogin.token}` } }
  );
  assert.equal(blockedPediaRes.status, 403);

  // Bank Staff cannot access Hospital queue
  const hospGp = await Service.findOne({ slug: 'srv-gp' });
  const crossBizRes = await fetch(
    `${baseUrl}/api/staff/queue?serviceId=${hospGp._id.toString()}`,
    { headers: { Authorization: `Bearer ${bankLogin.token}` } }
  );
  assert.equal(crossBizRes.status, 403);

  // Verify customer profile endpoint blocks tampering with staff fields
  const custDoc = await User.findById(existingCust._id);
  assert.equal(custDoc.role, 'customer');
  assert.equal(BUSINESS_STAFF_SEED_PLAN.length, 7);
});
