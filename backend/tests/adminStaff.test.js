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

let server;
let baseUrl;

before(async () => {
  const testDbUri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_admin_staff_test';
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

const api = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  return { status: res.status, data };
};

const setupTwoBusinessesWithAdmins = async () => {
  const passwordHash = await bcrypt.hash('AdminPass@2026', 10);

  const bizA = await Business.create({
    slug: 'biz-a-health',
    name: 'Apex Health Clinic',
    category: 'healthcare',
    categoryLabel: 'Healthcare',
    address: '101 MG Road',
    city: 'Ahmedabad',
    tokenPrefix: 'QL-A',
  });

  const bizB = await Business.create({
    slug: 'biz-b-bank',
    name: 'Metro Trust Bank',
    category: 'finance',
    categoryLabel: 'Banking & Finance',
    address: '202 CG Road',
    city: 'Ahmedabad',
    tokenPrefix: 'QL-B',
  });

  const [srvA1, srvA2, srvB1] = await Service.create([
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'general-opd',
      name: 'General OPD',
      durationMinutes: 15,
      feeAmount: 500,
    },
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'lab-sample',
      name: 'Lab Sample Collection',
      durationMinutes: 10,
      feeAmount: 300,
    },
    {
      businessId: bizB._id,
      businessSlug: bizB.slug,
      slug: 'account-desk',
      name: 'Account Opening Desk',
      durationMinutes: 20,
      feeAmount: 0,
    },
  ]);

  await User.create([
    {
      name: 'Admin A',
      email: 'admin.a@example.com',
      role: 'business_admin',
      businessId: bizA._id,
      passwordHash,
      isActive: true,
      isVerified: true,
    },
    {
      name: 'Admin B',
      email: 'admin.b@example.com',
      role: 'business_admin',
      businessId: bizB._id,
      passwordHash,
      isActive: true,
      isVerified: true,
    },
    {
      name: 'Customer C',
      email: 'customer.c@example.com',
      role: 'customer',
      passwordHash,
      isActive: true,
      isVerified: true,
    },
  ]);

  const loginA = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'admin.a@example.com', password: 'AdminPass@2026' },
  });
  const loginB = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'admin.b@example.com', password: 'AdminPass@2026' },
  });

  // Customer token signed directly via utility for role check
  const { signAuthToken } = await import('../src/utils/tokenUtils.js');
  const customerDoc = await User.findOne({ email: 'customer.c@example.com' });
  const customerToken = signAuthToken(customerDoc);

  return {
    bizA,
    bizB,
    srvA1,
    srvA2,
    srvB1,
    tokenA: loginA.data.token,
    tokenB: loginB.data.token,
    customerToken,
  };
};

test('Business Admin Staff CRUD, Multiple Service Assignment, Password Hashing & Isolation', async () => {
  const { bizA, bizB, srvA1, srvA2, srvB1, tokenA, tokenB, customerToken } =
    await setupTwoBusinessesWithAdmins();

  // Unauthorized roles blocked (unauthenticated 401, customer 403)
  const unauthRes = await api('/api/admin/staff', { method: 'GET' });
  assert.equal(unauthRes.status, 401);

  const custRes = await api('/api/admin/staff', { method: 'GET', token: customerToken });
  assert.equal(custRes.status, 403);

  // 1. Create Staff 1 with MULTIPLE services + spoofed businessId & role ignored
  const create1 = await api('/api/admin/staff', {
    method: 'POST',
    token: tokenA,
    body: {
      name: 'Priya Sharma',
      email: 'PRIYA.Staff@Example.com',
      phone: '+91 98765 43210',
      password: 'StaffPassword@1',
      businessId: bizB._id.toString(), // spoof attempt
      role: 'business_admin', // spoof attempt
      assignedServiceIds: [srvA1._id.toString(), srvA2._id.toString()],
    },
  });

  assert.equal(create1.status, 201);
  assert.equal(create1.data.success, true);
  assert.equal(create1.data.staff.role, 'staff');
  assert.equal(create1.data.staff.businessId, bizA._id.toString());
  assert.equal(create1.data.staff.isActive, true);
  assert.deepEqual(create1.data.staff.assignedServiceIds, [
    srvA1._id.toString(),
    srvA2._id.toString(),
  ]);
  assert.equal(create1.data.staff.assignedServices.length, 2);
  assert.equal('passwordHash' in create1.data.staff, false);
  assert.equal(JSON.stringify(create1.data).includes('passwordHash'), false);

  // Confirm password is hashed in MongoDB & staff can log in via /api/auth/staff/login
  const dbStaff1 = await User.findById(create1.data.staff.id).select('+passwordHash');
  assert.ok(dbStaff1.passwordHash);
  assert.notEqual(dbStaff1.passwordHash, 'StaffPassword@1');
  assert.equal(await bcrypt.compare('StaffPassword@1', dbStaff1.passwordHash), true);

  const staffLoginRes = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'priya.staff@example.com', password: 'StaffPassword@1' },
  });
  assert.equal(staffLoginRes.status, 200);
  const staffToken = staffLoginRes.data.token;

  // Staff role cannot access Business Admin staff management endpoints
  const staffBlocked = await api('/api/admin/staff', { method: 'GET', token: staffToken });
  assert.equal(staffBlocked.status, 403);

  // 2. Same service can be assigned to a second staff member (many-to-many)
  const create2 = await api('/api/admin/staff', {
    method: 'POST',
    token: tokenA,
    body: {
      name: 'Rohan Mehta',
      email: 'rohan.staff@example.com',
      phone: '+91 98222 11111',
      password: 'StaffPassword@2',
      assignedServiceIds: [srvA2._id.toString()],
    },
  });
  assert.equal(create2.status, 201);
  assert.deepEqual(create2.data.staff.assignedServiceIds, [srvA2._id.toString()]);

  // 3. Duplicate email rejected cleanly (409)
  const dupRes = await api('/api/admin/staff', {
    method: 'POST',
    token: tokenA,
    body: {
      name: 'Duplicate Staff',
      email: 'priya.staff@example.com',
      password: 'StaffPassword@3',
      assignedServiceIds: [srvA1._id.toString()],
    },
  });
  assert.equal(dupRes.status, 409);

  // 4. Assigning a service belonging to Business B rejected (400)
  const badServiceRes = await api('/api/admin/staff', {
    method: 'POST',
    token: tokenA,
    body: {
      name: 'Invalid Svc Staff',
      email: 'badsvc@example.com',
      password: 'StaffPassword@4',
      assignedServiceIds: [srvA1._id.toString(), srvB1._id.toString()],
    },
  });
  assert.equal(badServiceRes.status, 400);

  // 5. GET /api/admin/staff scoped strictly per business + includes service details & no passwordHash
  const listA = await api('/api/admin/staff', { method: 'GET', token: tokenA });
  assert.equal(listA.status, 200);
  assert.equal(listA.data.staff.length, 2);
  assert.equal(
    listA.data.staff[0].assignedServices.every((s) => typeof s.name === 'string'),
    true
  );
  assert.equal(JSON.stringify(listA.data).includes('passwordHash'), false);

  const listB = await api('/api/admin/staff', { method: 'GET', token: tokenB });
  assert.equal(listB.status, 200);
  assert.equal(listB.data.staff.length, 0);

  // 6. PUT /api/admin/staff/:staffId updates allowed fields, validates services & blocks protected fields
  const updateRes = await api(`/api/admin/staff/${create1.data.staff.id}`, {
    method: 'PUT',
    token: tokenA,
    body: {
      name: 'Priya Sharma Senior',
      phone: '+91 98765 99999',
      assignedServiceIds: [srvA1._id.toString()],
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.staff.name, 'Priya Sharma Senior');
  assert.deepEqual(updateRes.data.staff.assignedServiceIds, [srvA1._id.toString()]);

  // Protected fields (role / businessId) rejected on update
  const roleTamper = await api(`/api/admin/staff/${create1.data.staff.id}`, {
    method: 'PUT',
    token: tokenA,
    body: { role: 'business_admin' },
  });
  assert.equal(roleTamper.status, 403);

  // Invalid cross-business service rejected on update
  const updateBadSvc = await api(`/api/admin/staff/${create1.data.staff.id}`, {
    method: 'PUT',
    token: tokenA,
    body: { assignedServiceIds: [srvB1._id.toString()] },
  });
  assert.equal(updateBadSvc.status, 400);

  // Cross-business update/status blocked (403)
  const crossUpdate = await api(`/api/admin/staff/${create1.data.staff.id}`, {
    method: 'PUT',
    token: tokenB,
    body: { name: 'Hijacked' },
  });
  assert.equal(crossUpdate.status, 403);

  const crossStatus = await api(`/api/admin/staff/${create1.data.staff.id}/status`, {
    method: 'PATCH',
    token: tokenB,
    body: { isActive: false },
  });
  assert.equal(crossStatus.status, 403);

  // 7. PATCH /api/admin/staff/:staffId/status deactivates & reactivates without deleting record
  const deactivateRes = await api(`/api/admin/staff/${create1.data.staff.id}/status`, {
    method: 'PATCH',
    token: tokenA,
    body: { isActive: false },
  });
  assert.equal(deactivateRes.status, 200);
  assert.equal(deactivateRes.data.staff.isActive, false);
  assert.ok(await User.findById(create1.data.staff.id), 'Staff record must not be deleted');

  // Deactivated staff cannot log in
  const blockedLogin = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'priya.staff@example.com', password: 'StaffPassword@1' },
  });
  assert.equal(blockedLogin.status, 403);

  // Reactivate staff
  const reactivateRes = await api(`/api/admin/staff/${create1.data.staff.id}/status`, {
    method: 'PATCH',
    token: tokenA,
    body: { isActive: true },
  });
  assert.equal(reactivateRes.status, 200);
  assert.equal(reactivateRes.data.staff.isActive, true);

  const restoredLogin = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'priya.staff@example.com', password: 'StaffPassword@1' },
  });
  assert.equal(restoredLogin.status, 200);
});
