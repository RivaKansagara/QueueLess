import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { io as createSocketClient } from 'socket.io-client';
import { createHttpServerWithSocket } from '../src/server.js';
import { Business } from '../src/models/Business.js';
import { Service } from '../src/models/Service.js';
import { User } from '../src/models/User.js';
import { Booking } from '../src/models/Booking.js';
import { Notification } from '../src/models/Notification.js';
import { computeScheduledSlots } from '../src/utils/queueEngine.js';
import { getISTDateKey } from '../src/utils/dateTimeUtils.js';
import { signAuthToken } from '../src/utils/tokenUtils.js';

let server;
let ioServer;
let baseUrl;

before(async () => {
  const testDbUri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_staff_queue_test';
  await mongoose.connect(testDbUri);

  const built = createHttpServerWithSocket();
  server = built.httpServer;
  ioServer = built.io;
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (ioServer) {
    ioServer.close();
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await Notification.deleteMany({});
  await Booking.deleteMany({});
  await User.deleteMany({});
  await Service.deleteMany({});
  await Business.deleteMany({});
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Notification.deleteMany({});
  await Booking.deleteMany({});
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

const createSeedBooking = ({
  tokenCode,
  customerId,
  business,
  service,
  status,
  bookingType = 'walk_in',
  dateKey,
  queueOrder = 1,
  slotId = null,
  slotLabel = 'Walk-in Queue (Live)',
}) =>
  Booking.create({
    bookingRef: `BK-${tokenCode}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tokenCode,
    customerId,
    businessId: business._id,
    businessSlug: business.slug,
    serviceId: service._id,
    serviceSlug: service.slug,
    bookingType,
    dateKey,
    slotId,
    slotLabel,
    slotStartAt: new Date(),
    slotEndAt: new Date(Date.now() + 30 * 60 * 1000),
    counterId: service.assignedCounterId || 'c1',
    counterName: service.assignedCounterName || 'Counter 1',
    staffName: 'Duty Staff',
    businessName: business.name,
    businessCategory: business.category,
    businessCategoryLabel: business.categoryLabel,
    serviceName: service.name,
    durationMinutes: service.durationMinutes,
    feeAmount: service.feeAmount,
    feeType: service.feeType,
    customerName: `Visitor ${tokenCode}`,
    customerPhone: '+91 98000 00001',
    customerEmail: `${tokenCode.toLowerCase()}@example.com`,
    status,
    queueOrder,
    qrToken: `qr-${tokenCode}`,
    qrTokenHash: `hash-${tokenCode}-${Math.random().toString(36).slice(2)}`,
    qrNonce: `nonce-${tokenCode}`,
    completedAt: status === 'Completed' ? new Date() : null,
  });

test('Staff Assigned Services, Separate Service Queues, Multi-Staff Sharing & Strict Access Controls', async () => {
  const todayIST = getISTDateKey();
  const passwordHash = await bcrypt.hash('StaffPass@2026', 10);

  const [bizA, bizB] = await Business.create([
    {
      slug: 'biz-a-care',
      name: 'Apex Specialty Hospital',
      category: 'healthcare',
      categoryLabel: 'Healthcare',
      address: '101 MG Road',
      city: 'Mumbai',
      tokenPrefix: 'QL-A',
      defaultServingToken: 'QL-A-100',
    },
    {
      slug: 'biz-b-fin',
      name: 'Metro Trust Bank',
      category: 'finance',
      categoryLabel: 'Banking & Finance',
      address: '202 CG Road',
      city: 'Ahmedabad',
      tokenPrefix: 'QL-B',
      defaultServingToken: 'QL-B-100',
    },
  ]);

  const [srvA1, srvA2, srvAUnassigned, srvAInactive, srvB1] = await Service.create([
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'srv-opd',
      name: 'General Physician OPD',
      durationMinutes: 10,
      feeAmount: 500,
      assignedCounterId: 'c1',
      assignedCounterName: 'Counter 1',
      isActive: true,
    },
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'srv-cardio',
      name: 'Cardiology Screening',
      durationMinutes: 20,
      feeAmount: 1500,
      assignedCounterId: 'c2',
      assignedCounterName: 'Counter 2',
      isActive: true,
    },
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'srv-pedia',
      name: 'Pediatrics Desk',
      durationMinutes: 15,
      feeAmount: 700,
      assignedCounterId: 'c3',
      assignedCounterName: 'Counter 3',
      isActive: true,
    },
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'srv-inactive',
      name: 'Archived Clinic',
      durationMinutes: 15,
      feeAmount: 400,
      isActive: false,
    },
    {
      businessId: bizB._id,
      businessSlug: bizB.slug,
      slug: 'srv-loan',
      name: 'Loan Advisory',
      durationMinutes: 25,
      feeAmount: 0,
      isActive: true,
    },
  ]);

  const [staff1, staff2, adminA, cust1, cust2, cust3, cust4, cust5] = await User.create([
    {
      name: 'Staff One',
      email: 'staff1@apex.com',
      role: 'staff',
      businessId: bizA._id,
      assignedServiceIds: [srvA1._id, srvA2._id, srvAInactive._id],
      passwordHash,
      isActive: true,
      isVerified: true,
    },
    {
      name: 'Staff Two',
      email: 'staff2@apex.com',
      role: 'staff',
      businessId: bizA._id,
      // Shares srvA2 with Staff One, does NOT have srvA1
      assignedServiceIds: [srvA2._id],
      passwordHash,
      isActive: true,
      isVerified: true,
    },
    {
      name: 'Admin A',
      email: 'admin@apex.com',
      role: 'business_admin',
      businessId: bizA._id,
      passwordHash,
      isActive: true,
      isVerified: true,
    },
    { name: 'C1', email: 'c1@example.com', role: 'customer', isVerified: true },
    { name: 'C2', email: 'c2@example.com', role: 'customer', isVerified: true },
    { name: 'C3', email: 'c3@example.com', role: 'customer', isVerified: true },
    { name: 'C4', email: 'c4@example.com', role: 'customer', isVerified: true },
    { name: 'C5', email: 'c5@example.com', role: 'customer', isVerified: true },
  ]);

  // Populate separate queues for srvA1, srvA2, and bizB's srvB1
  await createSeedBooking({
    tokenCode: 'QL-A-101',
    customerId: cust1._id,
    business: bizA,
    service: srvA1,
    status: 'Serving',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 101,
  });
  await createSeedBooking({
    tokenCode: 'QL-A-102',
    customerId: cust2._id,
    business: bizA,
    service: srvA1,
    status: 'Near Turn',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 102,
  });
  await createSeedBooking({
    tokenCode: 'QL-A-103',
    customerId: cust3._id,
    business: bizA,
    service: srvA1,
    status: 'Waiting',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 103,
  });
  await createSeedBooking({
    tokenCode: 'QL-A-100',
    customerId: cust4._id,
    business: bizA,
    service: srvA1,
    status: 'Completed',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 100,
  });
  await createSeedBooking({
    tokenCode: 'QL-A-099',
    customerId: cust5._id,
    business: bizA,
    service: srvA1,
    status: 'No Show',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 99,
  });

  // Service A2 queue (scheduled + walk-in)
  await createSeedBooking({
    tokenCode: 'QL-A-S501',
    customerId: cust1._id,
    business: bizA,
    service: srvA2,
    status: 'Confirmed',
    bookingType: 'scheduled',
    dateKey: todayIST,
    queueOrder: 501,
    slotId: '10:00-10:30',
    slotLabel: '10:00 AM – 10:30 AM IST',
  });

  // Foreign Business B booking (must never appear in Biz A staff responses)
  await createSeedBooking({
    tokenCode: 'QL-B-101',
    customerId: cust1._id,
    business: bizB,
    service: srvB1,
    status: 'Waiting',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 101,
  });

  const staff1Login = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: staff1.email, password: 'StaffPass@2026' },
  });
  assert.equal(staff1Login.status, 200);
  const staff1Token = staff1Login.data.token;

  const staff2Login = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: staff2.email, password: 'StaffPass@2026' },
  });
  assert.equal(staff2Login.status, 200);
  const staff2Token = staff2Login.data.token;

  const adminToken = signAuthToken(adminA);
  const custToken = signAuthToken(cust1);

  // 1. Role & auth protection checks
  const unauthRes = await api('/api/staff/services');
  assert.equal(unauthRes.status, 401);

  const custBlocked = await api('/api/staff/services', { token: custToken });
  assert.equal(custBlocked.status, 403);

  const adminBlocked = await api('/api/staff/services', { token: adminToken });
  assert.equal(adminBlocked.status, 403);

  const custQueueBlocked = await api(`/api/staff/queue?serviceId=${srvA1._id}`, {
    token: custToken,
  });
  assert.equal(custQueueBlocked.status, 403);

  const adminQueueBlocked = await api(`/api/staff/queue?serviceId=${srvA1._id}`, {
    token: adminToken,
  });
  assert.equal(adminQueueBlocked.status, 403);

  // 2. Assigned active services only (with spoofed businessId query ignored)
  const servicesRes1 = await api(`/api/staff/services?businessId=${bizB._id}`, {
    token: staff1Token,
  });
  assert.equal(servicesRes1.status, 200);
  assert.equal(servicesRes1.data.business.id, bizA._id.toString());
  assert.equal(servicesRes1.data.dateKey, todayIST);
  const returnedIds1 = servicesRes1.data.services.map((s) => s.id).sort();
  assert.deepEqual(
    returnedIds1,
    [srvA1._id.toString(), srvA2._id.toString()].sort(),
    'Must return only active assigned services for staff business'
  );

  // Check service summaries accuracy
  const srv1Summary = servicesRes1.data.services.find((s) => s.id === srvA1._id.toString());
  assert.equal(srv1Summary.queueSummary.servingCount, 1);
  assert.equal(srv1Summary.queueSummary.waitingCount, 2);
  assert.equal(srv1Summary.queueSummary.completedCount, 1);
  assert.equal(srv1Summary.queueSummary.currentServing, 'QL-A-101');

  const srv2Summary = servicesRes1.data.services.find((s) => s.id === srvA2._id.toString());
  assert.equal(srv2Summary.queueSummary.scheduledWaitingCount, 1);
  assert.equal(srv2Summary.queueSummary.waitingCount, 1);

  // 3. Unassigned service rejection (403)
  const unassignedQueueRes = await api(`/api/staff/queue?serviceId=${srvAUnassigned._id}`, {
    token: staff1Token,
  });
  assert.equal(unassignedQueueRes.status, 403);

  // 4. Cross-business service rejection (403)
  const crossBizQueueRes = await api(`/api/staff/queue?serviceId=${srvB1._id}`, {
    token: staff1Token,
  });
  assert.equal(crossBizQueueRes.status, 403);

  // Invalid dateKey rejected (400)
  const badDateRes = await api(
    `/api/staff/queue?serviceId=${srvA1._id}&dateKey=not-a-date`,
    { token: staff1Token }
  );
  assert.equal(badDateRes.status, 400);

  // 5. Separate queues for srvA1 vs srvA2
  const queueA1Res = await api(`/api/staff/queue?serviceId=${srvA1._id}`, {
    token: staff1Token,
  });
  assert.equal(queueA1Res.status, 200);
  assert.equal(queueA1Res.data.dateKey, todayIST);
  assert.equal(queueA1Res.data.currentlyServing.tokenCode, 'QL-A-101');
  assert.deepEqual(
    queueA1Res.data.waitingTokens.map((t) => t.tokenCode),
    ['QL-A-102', 'QL-A-103']
  );
  assert.deepEqual(
    queueA1Res.data.completedTokens.map((t) => t.tokenCode),
    ['QL-A-100']
  );
  assert.deepEqual(
    queueA1Res.data.noShowTokens.map((t) => t.tokenCode),
    ['QL-A-099']
  );
  assert.deepEqual(queueA1Res.data.summary, {
    currentServingCode: 'QL-A-101',
    servingCount: 1,
    waitingCount: 2,
    walkInWaitingCount: 2,
    scheduledWaitingCount: 0,
    completedCount: 1,
    noShowCount: 1,
    cancelledCount: 0,
  });
  // Ensure QR secret fields are never leaked in staff payloads
  assert.equal(JSON.stringify(queueA1Res.data).includes('qrTokenHash'), false);

  const queueA2Res = await api(`/api/staff/queue?serviceId=${srvA2._id}`, {
    token: staff1Token,
  });
  assert.equal(queueA2Res.status, 200);
  assert.equal(queueA2Res.data.currentlyServing, null);
  assert.deepEqual(
    queueA2Res.data.waitingTokens.map((t) => t.tokenCode),
    ['QL-A-S501']
  );
  assert.equal(queueA2Res.data.summary.scheduledWaitingCount, 1);

  // 6. Multiple staff assigned to the same service (Staff Two sees srvA2, rejected from srvA1)
  const servicesRes2 = await api('/api/staff/services', { token: staff2Token });
  assert.equal(servicesRes2.status, 200);
  assert.deepEqual(
    servicesRes2.data.services.map((s) => s.id),
    [srvA2._id.toString()]
  );

  const staff2QueueA2 = await api(`/api/staff/queue?serviceId=${srvA2._id}`, {
    token: staff2Token,
  });
  assert.equal(staff2QueueA2.status, 200);
  assert.deepEqual(
    staff2QueueA2.data.waitingTokens.map((t) => t.tokenCode),
    ['QL-A-S501']
  );

  const staff2QueueA1 = await api(`/api/staff/queue?serviceId=${srvA1._id}`, {
    token: staff2Token,
  });
  assert.equal(staff2QueueA1.status, 403);
});

test('Staff Queue Actions: Call Next, Concurrent Call Next Lock, Complete, No-Show Capacity Release, Recall & Socket.IO', async () => {
  const todayIST = getISTDateKey();
  const passwordHash = await bcrypt.hash('StaffPass@2026', 10);

  const [bizA, bizB] = await Business.create([
    {
      slug: 'biz-a-actions',
      name: 'Apex Action Clinic',
      category: 'healthcare',
      categoryLabel: 'Healthcare',
      address: '101 MG Road',
      city: 'Mumbai',
      openMinutes: 0,
      closeMinutes: 1440,
      tokenPrefix: 'QL-ACT',
      defaultServingToken: 'QL-ACT-100',
    },
    {
      slug: 'biz-b-actions',
      name: 'Other Action Bank',
      category: 'finance',
      categoryLabel: 'Banking & Finance',
      address: '202 CG Road',
      city: 'Ahmedabad',
      tokenPrefix: 'QL-OTH',
      defaultServingToken: 'QL-OTH-100',
    },
  ]);

  const [srvA1, srvA2, srvB1] = await Service.create([
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'opd-one',
      name: 'General OPD',
      durationMinutes: 15,
      feeAmount: 500,
      slotDurationMinutes: 60,
      slotCapacity: 2,
      assignedCounterId: 'c1',
      assignedCounterName: 'Counter 1',
      isActive: true,
    },
    {
      businessId: bizA._id,
      businessSlug: bizA.slug,
      slug: 'lab-two',
      name: 'Diagnostics Lab',
      durationMinutes: 10,
      feeAmount: 300,
      assignedCounterId: 'c2',
      assignedCounterName: 'Counter 2',
      isActive: true,
    },
    {
      businessId: bizB._id,
      businessSlug: bizB.slug,
      slug: 'bank-desk',
      name: 'Bank Desk',
      durationMinutes: 20,
      feeAmount: 0,
      assignedCounterId: 'c1',
      assignedCounterName: 'Counter 1',
      isActive: true,
    },
  ]);

  const [staff1, staff2, cust1, cust2, cust3] = await User.create([
    {
      name: 'Counter Staff 1',
      email: 'act.staff1@apex.com',
      role: 'staff',
      businessId: bizA._id,
      assignedServiceIds: [srvA1._id],
      passwordHash,
      isActive: true,
      isVerified: true,
    },
    {
      name: 'Counter Staff 2',
      email: 'act.staff2@apex.com',
      role: 'staff',
      businessId: bizA._id,
      assignedServiceIds: [srvA1._id], // Shares srvA1 with Staff 1 for concurrency test
      passwordHash,
      isActive: true,
      isVerified: true,
    },
    { name: 'Cust One', email: 'act.c1@example.com', role: 'customer', isVerified: true },
    { name: 'Cust Two', email: 'act.c2@example.com', role: 'customer', isVerified: true },
    { name: 'Cust Three', email: 'act.c3@example.com', role: 'customer', isVerified: true },
  ]);

  const bkWalk1 = await createSeedBooking({
    tokenCode: 'QL-ACT-101',
    customerId: cust1._id,
    business: bizA,
    service: srvA1,
    status: 'Waiting',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 101,
  });

  const bkWalk2 = await createSeedBooking({
    tokenCode: 'QL-ACT-102',
    customerId: cust2._id,
    business: bizA,
    service: srvA1,
    status: 'Waiting',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 102,
  });

  // Scheduled booking on srvA1 for today (23:00-24:00 slot so never past in IST)
  const bkScheduled = await createSeedBooking({
    tokenCode: 'QL-ACT-S501',
    customerId: cust3._id,
    business: bizA,
    service: srvA1,
    status: 'Confirmed',
    bookingType: 'scheduled',
    dateKey: todayIST,
    queueOrder: 501,
    slotId: '23:00-24:00',
    slotLabel: '11:00 PM – 12:00 AM IST',
  });

  // Unassigned service booking + cross-business booking
  const bkOtherSrv = await createSeedBooking({
    tokenCode: 'QL-ACT-201',
    customerId: cust2._id,
    business: bizA,
    service: srvA2,
    status: 'Waiting',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 201,
  });

  const bkForeignBiz = await createSeedBooking({
    tokenCode: 'QL-OTH-101',
    customerId: cust2._id,
    business: bizB,
    service: srvB1,
    status: 'Waiting',
    bookingType: 'walk_in',
    dateKey: todayIST,
    queueOrder: 101,
  });

  const [login1, login2] = await Promise.all([
    api('/api/auth/staff/login', {
      method: 'POST',
      body: { email: staff1.email, password: 'StaffPass@2026' },
    }),
    api('/api/auth/staff/login', {
      method: 'POST',
      body: { email: staff2.email, password: 'StaffPass@2026' },
    }),
  ]);
  const staff1Token = login1.data.token;
  const staff2Token = login2.data.token;

  // Connect customer Socket.IO listener to verify live updates & notifications
  const custSocket = createSocketClient(baseUrl, {
    auth: { token: signAuthToken(cust1) },
    transports: ['websocket'],
  });
  await new Promise((resolve) => custSocket.on('connect', resolve));
  custSocket.emit('queue:subscribe', {
    businessSlug: bizA.slug,
    serviceSlug: srvA1.slug,
    dateKey: todayIST,
  });
  await new Promise((r) => setTimeout(r, 80));

  const receivedBookingUpdates = [];
  const receivedNotifications = [];
  const receivedQueueUpdates = [];
  custSocket.on('booking:updated', (p) => receivedBookingUpdates.push(p));
  custSocket.on('notification:new', (p) => receivedNotifications.push(p));
  custSocket.on('queue:updated', (p) => receivedQueueUpdates.push(p));

  try {
    // 1. Concurrent Call Next by two staff assigned to srvA1:
    // ONLY 1 succeeds (promotes QL-ACT-101), the second gets 409 conflict!
    const [callA, callB] = await Promise.all([
      api('/api/staff/queue/call-next', {
        method: 'POST',
        token: staff1Token,
        body: { serviceId: srvA1._id.toString() },
      }),
      api('/api/staff/queue/call-next', {
        method: 'POST',
        token: staff2Token,
        body: { serviceId: srvA1._id.toString() },
      }),
    ]);

    const statuses = [callA.status, callB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const winnerCall = callA.status === 200 ? callA : callB;
    assert.equal(winnerCall.data.booking.tokenCode, 'QL-ACT-101');
    assert.equal(winnerCall.data.booking.status, 'Serving');

    const servingInDb = await Booking.countDocuments({
      businessId: bizA._id,
      serviceId: srvA1._id,
      dateKey: todayIST,
      status: 'Serving',
    });
    assert.equal(servingInDb, 1, 'Must never create >1 Serving booking for same service & date');

    await new Promise((r) => setTimeout(r, 120));
    assert.equal(
      receivedNotifications.some((n) => n.type === 'serving_now' && n.tokenCode === 'QL-ACT-101'),
      true
    );
    assert.equal(
      receivedBookingUpdates.some((b) => b.tokenCode === 'QL-ACT-101' && b.status === 'Serving'),
      true
    );
    assert.equal(receivedQueueUpdates.length >= 1, true);

    // 2. Complete & Recall must fail on non-Serving bookings
    const completeWaitingFail = await api(`/api/staff/queue/${bkWalk2._id}/complete`, {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA1._id.toString() },
    });
    assert.equal(completeWaitingFail.status, 400);

    const recallWaitingFail = await api(`/api/staff/queue/${bkWalk2._id}/recall`, {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA1._id.toString() },
    });
    assert.equal(recallWaitingFail.status, 400);

    // 3. Recall works on currently Serving booking without changing status or queueOrder
    const notifCountBeforeRecall = receivedNotifications.length;
    const recallRes = await api(`/api/staff/queue/${bkWalk1._id}/recall`, {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA1._id.toString() },
    });
    assert.equal(recallRes.status, 200);
    assert.equal(recallRes.data.booking.status, 'Serving');
    assert.equal(recallRes.data.booking.queueOrder, 101);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(receivedNotifications.length > notifCountBeforeRecall, true);

    // 4. Complete works on currently Serving booking, sets completedAt & recalculates positions
    const completeRes = await api(`/api/staff/queue/${bkWalk1._id}/complete`, {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA1._id.toString() },
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.data.booking.status, 'Completed');
    assert.ok(completeRes.data.booking.completedAt);

    const dbNotifsAfterComplete = await Notification.find({
      userId: cust1._id,
      bookingId: bkWalk1._id,
      type: 'booking_completed',
    });
    assert.equal(dbNotifsAfterComplete.length, 1);

    // 5. No-Show on scheduled booking sets status 'No Show', releases scheduled slot capacity, and notifies customer
    const slotsBeforeNoShow = await computeScheduledSlots({
      business: bizA,
      service: srvA1,
      dateKey: todayIST,
    });
    const targetSlotBefore = slotsBeforeNoShow.find((s) => s.slotId === '23:00-24:00');
    assert.equal(targetSlotBefore.bookedCount, 1);
    assert.equal(targetSlotBefore.remainingCapacity, 1);

    const noShowRes = await api(`/api/staff/queue/${bkScheduled._id}/no-show`, {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA1._id.toString() },
    });
    assert.equal(noShowRes.status, 200);
    assert.equal(noShowRes.data.booking.status, 'No Show');

    const slotsAfterNoShow = await computeScheduledSlots({
      business: bizA,
      service: srvA1,
      dateKey: todayIST,
    });
    const targetSlotAfter = slotsAfterNoShow.find((s) => s.slotId === '23:00-24:00');
    assert.equal(targetSlotAfter.bookedCount, 0);
    assert.equal(targetSlotAfter.remainingCapacity, 2);

    const noShowNotif = await Notification.findOne({
      userId: cust3._id,
      bookingId: bkScheduled._id,
    });
    assert.ok(noShowNotif);

    // 6. Cross-business & unassigned access strictly rejected (403)
    const unassignedCall = await api('/api/staff/queue/call-next', {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA2._id.toString() },
    });
    assert.equal(unassignedCall.status, 403);

    const foreignCall = await api('/api/staff/queue/call-next', {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvB1._id.toString() },
    });
    assert.equal(foreignCall.status, 403);

    // Mismatched booking belonging to srvA2 while passing assigned srvA1 -> 403
    const mismatchComplete = await api(`/api/staff/queue/${bkOtherSrv._id}/complete`, {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA1._id.toString() },
    });
    assert.equal(mismatchComplete.status, 403);

    const foreignNoShow = await api(`/api/staff/queue/${bkForeignBiz._id}/no-show`, {
      method: 'POST',
      token: staff1Token,
      body: { serviceId: srvA1._id.toString() },
    });
    assert.equal(foreignNoShow.status, 403);
  } finally {
    custSocket.disconnect();
  }
});
