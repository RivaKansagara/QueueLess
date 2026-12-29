import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createHttpServerWithSocket } from '../src/server.js';
import { User } from '../src/models/User.js';
import { Business } from '../src/models/Business.js';
import { Service } from '../src/models/Service.js';
import { Booking } from '../src/models/Booking.js';
import { Payment } from '../src/models/Payment.js';
import { Notification } from '../src/models/Notification.js';
import { QueueCounter } from '../src/models/QueueCounter.js';
import { BusinessRegistrationRequest } from '../src/models/BusinessRegistrationRequest.js';
import { ensureBusinessesSeeded, resetSeedCacheForTests } from '../src/seed/seedBusinesses.js';
import { signAuthToken } from '../src/utils/tokenUtils.js';

let httpServer;
let baseUrl;

before(async () => {
  const testDbUri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_step1_test';
  await mongoose.connect(testDbUri);

  const created = createHttpServerWithSocket();
  httpServer = created.httpServer;
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const addr = httpServer.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await Promise.all([
    User.deleteMany({}),
    Business.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
    Notification.deleteMany({}),
    QueueCounter.deleteMany({}),
    BusinessRegistrationRequest.deleteMany({}),
  ]);
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Business.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
    Notification.deleteMany({}),
    QueueCounter.deleteMany({}),
    BusinessRegistrationRequest.deleteMany({}),
  ]);
  resetSeedCacheForTests();
  await ensureBusinessesSeeded();
});

const api = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  return { status: res.status, data };
};

test('Complete Business Registration -> Single Global Admin Approval -> Service & Staff Creation -> Staff Isolation', async () => {
  // 1. Seed single global Admin (role: 'admin', no businessId) and verified Customer
  const adminPasswordHash = await bcrypt.hash('AdminPass#2026', 10);
  const adminUser = await User.create({
    name: 'Global QueueLess Admin',
    email: 'global.admin@queueless.local',
    role: 'admin',
    businessId: null,
    passwordHash: adminPasswordHash,
    isActive: true,
    isVerified: true,
  });

  const customerUser = await User.create({
    name: 'Kiran Joshi',
    email: 'kiran.cust@example.com',
    phone: '+91 9876543211',
    role: 'customer',
    isActive: true,
    isVerified: true,
  });
  const customerToken = signAuthToken(customerUser);

  // 2. Public Business Registration saves strictly as 'pending' in MongoDB & blocks duplicates
  const badReg = await api('/api/businesses/register', {
    method: 'POST',
    body: { businessName: 'A', businessType: 'healthcare', email: 'bad' },
  });
  assert.equal(badReg.status, 400);

  const reg1 = await api('/api/businesses/register', {
    method: 'POST',
    body: {
      businessName: 'Sunrise Care Diagnostics',
      businessType: 'healthcare',
      ownerName: 'Dr. Meera Kulkarni',
      email: 'contact@sunrisecare.example',
      phone: '+91 9898989898',
      address: '45 MG Road, Navrangpura',
      city: 'Ahmedabad',
      state: 'Gujarat',
      description: 'Pathology and outpatient diagnostic laboratory.',
    },
  });
  assert.equal(reg1.status, 201);
  assert.equal(reg1.data.request.status, 'pending');

  const dbReq = await BusinessRegistrationRequest.findById(reg1.data.request.id);
  assert.equal(dbReq.status, 'pending');
  assert.equal(dbReq.approvedBusinessId, null);

  // Duplicate pending registration blocked (409)
  const dupReg = await api('/api/businesses/register', {
    method: 'POST',
    body: {
      businessName: 'Sunrise Care Copy',
      businessType: 'healthcare',
      ownerName: 'Dr. Meera Kulkarni',
      email: 'contact@sunrisecare.example',
      phone: '+91 9898989898',
      address: '45 MG Road',
      city: 'Ahmedabad',
      state: 'Gujarat',
    },
  });
  assert.equal(dupReg.status, 409);

  // Pending business MUST NOT appear in public listing
  const publicBefore = await api('/api/businesses');
  assert.equal(
    publicBefore.data.businesses.some((b) => b.name === 'Sunrise Care Diagnostics'),
    false
  );

  // Second registration request to test Admin rejection
  const reg2 = await api('/api/businesses/register', {
    method: 'POST',
    body: {
      businessName: 'Rejected Demo Venue',
      businessType: 'other',
      ownerName: 'Test Applicant',
      email: 'reject@example.com',
      phone: '+91 9123456789',
      address: '10 Test Street',
      city: 'Surat',
      state: 'Gujarat',
    },
  });
  assert.equal(reg2.status, 201);

  // 3. Single Admin logs in through existing Staff & Admin endpoint (/api/auth/staff/login)
  const adminLoginRes = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'global.admin@queueless.local', password: 'AdminPass#2026' },
  });
  assert.equal(adminLoginRes.status, 200);
  assert.equal(adminLoginRes.data.user.role, 'admin');
  assert.equal(adminLoginRes.data.user.businessId, null);
  assert.equal('passwordHash' in adminLoginRes.data.user, false);
  const adminToken = adminLoginRes.data.token;

  // Customer cannot access Admin APIs (403)
  const custAdminAttempt = await api('/api/admin/overview', { token: customerToken });
  assert.equal(custAdminAttempt.status, 403);

  // 4. Admin rejects reg2 and approves reg1 (generating unique businessCode + Business document)
  const rejectRes = await api(`/api/admin/business-requests/${reg2.data.request.id}/reject`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Incomplete verification documents.' },
  });
  assert.equal(rejectRes.status, 200);
  assert.equal(rejectRes.data.request.status, 'rejected');

  const approveRes = await api(`/api/admin/business-requests/${reg1.data.request.id}/approve`, {
    method: 'POST',
    token: adminToken,
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.data.request.status, 'approved');
  assert.ok(approveRes.data.business.businessCode.startsWith('QL-BIZ-'));
  const newBizId = approveRes.data.business.mongoId;
  const newBizSlug = approveRes.data.business.slug;

  // 5. Admin sees all businesses (6 seeded + 1 approved = 7) and can create/edit/deactivate
  const allBizRes = await api('/api/admin/businesses', { token: adminToken });
  assert.equal(allBizRes.status, 200);
  assert.equal(allBizRes.data.businesses.length, 7);

  // 6. Admin adds multiple services (free, fixed, starting_from) strictly linked to the new business
  const srv1Res = await api('/api/admin/services', {
    method: 'POST',
    token: adminToken,
    body: {
      businessId: newBizId,
      name: 'Blood Sample Desk',
      durationMinutes: 15,
      feeType: 'free',
      feeAmount: 0,
      assignedCounterName: 'Counter 1',
    },
  });
  assert.equal(srv1Res.status, 201);
  assert.equal(srv1Res.data.service.businessId, newBizId);

  const srv2Res = await api('/api/admin/services', {
    method: 'POST',
    token: adminToken,
    body: {
      businessId: newBizId,
      name: 'Full Body Checkup',
      durationMinutes: 30,
      feeType: 'fixed',
      feeAmount: 1200,
      assignedCounterName: 'Counter 2',
    },
  });
  assert.equal(srv2Res.status, 201);

  const srv3Res = await api('/api/admin/services', {
    method: 'POST',
    token: adminToken,
    body: {
      businessId: newBizId,
      name: 'Temporary Unused Desk',
      durationMinutes: 10,
      feeType: 'starting_from',
      feeAmount: 250,
    },
  });
  assert.equal(srv3Res.status, 201);

  // Edit fee & delete unused service
  const editSrvRes = await api(`/api/admin/services/${srv2Res.data.service.mongoId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { feeType: 'starting_from', feeAmount: 999 },
  });
  assert.equal(editSrvRes.status, 200);
  assert.equal(editSrvRes.data.service.feeAmount, 999);
  assert.equal(editSrvRes.data.service.feeType, 'starting_from');

  const delUnusedRes = await api(`/api/admin/services/${srv3Res.data.service.mongoId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(delUnusedRes.status, 200);

  // Now public /api/businesses includes the newly approved & active business with its active services
  const publicAfter = await api('/api/businesses');
  assert.equal(
    publicAfter.data.businesses.some((b) => b.slug === newBizSlug),
    true
  );

  // 7. Admin creates Staff credentials for the approved business & assigns multiple services
  const otherBiz = await Business.findOne({ slug: 'biz-mercantile-bank' });
  const otherBizSrv = await Service.findOne({ businessId: otherBiz._id });

  // Reject assigning cross-business service to this staff member
  const badStaffRes = await api('/api/admin/staff', {
    method: 'POST',
    token: adminToken,
    body: {
      businessId: newBizId,
      name: 'Cross Biz Attempt',
      email: 'badstaff@sunrisecare.example',
      password: 'TempPassword@123',
      assignedServiceIds: [otherBizSrv._id.toString()],
    },
  });
  assert.equal(badStaffRes.status, 400);

  const goodStaffRes = await api('/api/admin/staff', {
    method: 'POST',
    token: adminToken,
    body: {
      businessId: newBizId,
      name: 'Rohan Desai',
      email: 'rohan.staff@sunrisecare.example',
      phone: '+91 9777766666',
      password: 'TempPassword@123',
      assignedServiceIds: [srv1Res.data.service.mongoId, srv2Res.data.service.mongoId],
    },
  });
  assert.equal(goodStaffRes.status, 201);
  assert.ok(goodStaffRes.data.staff.staffCode.startsWith('QL-STF-'));
  assert.equal(goodStaffRes.data.staff.businessId, newBizId);
  assert.equal(goodStaffRes.data.staff.assignedServices.length, 2);

  // Verify bcrypt hashed password in MongoDB
  const dbStaff = await User.findById(goodStaffRes.data.staff.id).select('+passwordHash');
  assert.ok(dbStaff.passwordHash);
  assert.notEqual(dbStaff.passwordHash, 'TempPassword@123');
  assert.equal(await bcrypt.compare('TempPassword@123', dbStaff.passwordHash), true);

  // 8. Staff logs in -> restricted ONLY to Sunrise Care Diagnostics & assigned services; blocked from Admin APIs
  const staffLoginRes = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'rohan.staff@sunrisecare.example', password: 'TempPassword@123' },
  });
  assert.equal(staffLoginRes.status, 200);
  assert.equal(staffLoginRes.data.user.role, 'staff');
  const staffToken = staffLoginRes.data.token;

  const staffServicesRes = await api('/api/staff/services', { token: staffToken });
  assert.equal(staffServicesRes.status, 200);
  assert.equal(staffServicesRes.data.business.slug, newBizSlug);
  assert.equal(staffServicesRes.data.services.length, 2);

  // Staff MUST NEVER access Admin endpoints (403)
  const staffAdminBlock = await api('/api/admin/businesses', { token: staffToken });
  assert.equal(staffAdminBlock.status, 403);
  const staffOverviewBlock = await api('/api/admin/overview', { token: staffToken });
  assert.equal(staffOverviewBlock.status, 403);

  // Staff cannot access another business's service queue (403)
  const staffCrossQueue = await api(`/api/staff/queue?serviceId=${otherBizSrv._id}`, {
    token: staffToken,
  });
  assert.equal(staffCrossQueue.status, 403);

  // 9. Customer books free service at newly approved business -> Admin sees platform-wide booking & overview; deleting used service blocked (409)
  const bookingRes = await api('/api/bookings', {
    method: 'POST',
    token: customerToken,
    body: {
      businessId: newBizSlug,
      serviceId: srv1Res.data.service.slug,
      bookingType: 'walk_in',
    },
  });
  assert.equal(bookingRes.status, 201);

  const deleteUsedRes = await api(`/api/admin/services/${srv1Res.data.service.mongoId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deleteUsedRes.status, 409);

  const adminOverviewRes = await api('/api/admin/overview', { token: adminToken });
  assert.equal(adminOverviewRes.status, 200);
  assert.equal(adminOverviewRes.data.stats.totalBusinesses, 7);
  assert.equal(adminOverviewRes.data.stats.approvedRequests, 1);
  assert.equal(adminOverviewRes.data.stats.rejectedRequests, 1);
  assert.equal(adminOverviewRes.data.stats.todayBookings, 1);

  const adminBookingsRes = await api('/api/admin/bookings', { token: adminToken });
  assert.equal(adminBookingsRes.status, 200);
  assert.equal(adminBookingsRes.data.bookings.length, 1);
  assert.equal(adminBookingsRes.data.bookings[0].businessName, 'Sunrise Care Diagnostics');

  // 10. Admin deactivates business -> removed from public GET /api/businesses cleanly
  const deactivateRes = await api(`/api/admin/businesses/${newBizId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(deactivateRes.status, 200);
  assert.equal(deactivateRes.data.business.isActive, false);

  const publicAfterDeactivate = await api('/api/businesses');
  assert.equal(
    publicAfterDeactivate.data.businesses.some((b) => b.slug === newBizSlug),
    false
  );

  // Admin can still deactivate staff account cleanly
  const staffDeactivateRes = await api(`/api/admin/staff/${goodStaffRes.data.staff.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(staffDeactivateRes.status, 200);
  assert.equal(staffDeactivateRes.data.staff.isActive, false);

  // Suppressed unused lint notice for adminUser variable assertion
  assert.ok(adminUser._id);
});
