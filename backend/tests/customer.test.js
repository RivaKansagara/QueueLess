import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { io as createSocketClient } from 'socket.io-client';
import { createHttpServerWithSocket } from '../src/server.js';
import { User } from '../src/models/User.js';
import { Business } from '../src/models/Business.js';
import { Service } from '../src/models/Service.js';
import { Booking } from '../src/models/Booking.js';
import { QueueCounter } from '../src/models/QueueCounter.js';
import { Notification } from '../src/models/Notification.js';
import { ensureBusinessesSeeded, resetSeedCacheForTests } from '../src/seed/seedBusinesses.js';
import { signAuthToken } from '../src/utils/tokenUtils.js';
import { getISTDateKeyOffset } from '../src/utils/dateTimeUtils.js';

process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_queueless_customer_suite_12345';
process.env.QR_SIGNING_SECRET =
  process.env.QR_SIGNING_SECRET || 'test_qr_hmac_secret_queueless_12345';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_test_customer';

let httpServer;
let baseUrl;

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

const createVerifiedCustomer = async ({ name, email, phone }) => {
  const user = await User.create({
    name,
    email,
    phone,
    isVerified: true,
    role: 'customer',
  });
  const token = signAuthToken(user);
  return { user, token };
};

before(async () => {
  await mongoose.connect(TEST_MONGO_URI);
  await Promise.all([
    User.deleteMany({}),
    Business.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    QueueCounter.deleteMany({}),
    Notification.deleteMany({}),
  ]);
  resetSeedCacheForTests();
  await ensureBusinessesSeeded();

  const built = createHttpServerWithSocket();
  httpServer = built.httpServer;
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', resolve);
  });
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Booking.deleteMany({}),
    QueueCounter.deleteMany({}),
    Notification.deleteMany({}),
  ]);
});

after(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('Dynamic Businesses, Categories, INR Formatting & IST Slot Availability', async () => {
  const catRes = await api('/api/businesses/categories');
  assert.equal(catRes.status, 200);
  assert.ok(catRes.data.categories.length >= 6);

  const bizRes = await api('/api/businesses?category=healthcare');
  assert.equal(bizRes.status, 200);
  assert.ok(bizRes.data.businesses.length >= 1);

  const apex = bizRes.data.businesses.find((b) => b.slug === 'biz-apex-health');
  assert.ok(apex);
  assert.ok(apex.services.length >= 3);
  const cardio = apex.services.find((s) => s.id === 'srv-cardio');
  assert.equal(cardio.feeAmount, 1500);
  assert.ok(cardio.fee.includes('₹') && cardio.fee.includes('1,500.00'));
  assert.equal(cardio.fee.includes('$'), false);

  const tomorrowIST = getISTDateKeyOffset(1);
  const slotsRes = await api(`/api/businesses/biz-apex-health/services/srv-cardio/slots?date=${tomorrowIST}`);
  assert.equal(slotsRes.status, 200);
  assert.equal(slotsRes.data.timezone, 'Asia/Kolkata');
  assert.ok(slotsRes.data.slots.length > 0);
  assert.equal(slotsRes.data.slots[0].available, true);

  // Past date rejection
  const pastIST = getISTDateKeyOffset(-1);
  const pastRes = await api(`/api/businesses/biz-apex-health/services/srv-cardio/slots?date=${pastIST}`);
  assert.equal(pastRes.status, 400);
});

test('Walk-In Booking, Concurrent Duplicate Prevention, Atomic Token Numbers & Status Guards', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    phone: '+91 9876543210',
  });
  const c2 = await createVerifiedCustomer({
    name: 'Diya Patel',
    email: 'diya@example.com',
    phone: '+91 9876543211',
  });

  // Unauthenticated request fails
  const unauth = await api('/api/bookings', {
    method: 'POST',
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  assert.equal(unauth.status, 401);

  // Customer cannot forge status to Serving/Completed
  const forgeRes = await api('/api/bookings', {
    method: 'POST',
    token: c1.token,
    body: {
      businessId: 'biz-apex-health',
      serviceId: 'srv-gp',
      bookingType: 'walk_in',
      status: 'Serving',
    },
  });
  assert.equal(forgeRes.status, 403);

  // Direct unpaid request for paid service (srv-gp ₹500) must be rejected (402)
  const paidDirect = await api('/api/bookings', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  assert.equal(paidDirect.status, 402);

  // Simultaneous double-click booking on free service by SAME customer for SAME service -> 1 succeeds, 1 gets 409
  const [r1, r2] = await Promise.all([
    api('/api/bookings', {
      method: 'POST',
      token: c1.token,
      body: { businessId: 'biz-mercantile-bank', serviceId: 'srv-cash', bookingType: 'walk_in' },
    }),
    api('/api/bookings', {
      method: 'POST',
      token: c1.token,
      body: { businessId: 'biz-mercantile-bank', serviceId: 'srv-cash', bookingType: 'walk_in' },
    }),
  ]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  // Second customer concurrent booking gets distinct sequential token
  const r3 = await api('/api/bookings', {
    method: 'POST',
    token: c2.token,
    body: { businessId: 'biz-mercantile-bank', serviceId: 'srv-cash', bookingType: 'walk_in' },
  });
  assert.equal(r3.status, 201);
  const firstBooking = r1.status === 201 ? r1.data.booking : r2.data.booking;
  const secondBooking = r3.data.booking;
  assert.notEqual(firstBooking.tokenCode, secondBooking.tokenCode);
  assert.equal(secondBooking.peopleAhead, 1);
  assert.equal(secondBooking.feeAmount, 0);
  assert.equal(secondBooking.paymentStatus, 'not_required');
});

test('Real-Time Socket.IO Queue Updates, Cancellation & Notification Isolation Across 2 Sessions', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Kabir Mehta',
    email: 'kabir@example.com',
    phone: '+91 9811112222',
  });
  const c2 = await createVerifiedCustomer({
    name: 'Ananya Verma',
    email: 'ananya@example.com',
    phone: '+91 9833334444',
  });

  const sock1 = createSocketClient(baseUrl, { auth: { token: c1.token }, transports: ['websocket'] });
  const sock2 = createSocketClient(baseUrl, { auth: { token: c2.token }, transports: ['websocket'] });

  await Promise.all([
    new Promise((resolve) => sock1.on('connect', resolve)),
    new Promise((resolve) => sock2.on('connect', resolve)),
  ]);

  const b1Res = await api('/api/bookings', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-mercantile-bank', serviceId: 'srv-cash', bookingType: 'walk_in' },
  });
  const b2Res = await api('/api/bookings', {
    method: 'POST',
    token: c2.token,
    body: { businessId: 'biz-mercantile-bank', serviceId: 'srv-cash', bookingType: 'walk_in' },
  });
  assert.equal(b1Res.status, 201);
  assert.equal(b2Res.status, 201);
  assert.equal(b2Res.data.booking.peopleAhead, 1);

  const c2UpdatedPromise = new Promise((resolve) => {
    sock2.on('booking:updated', (payload) => {
      if (payload.tokenCode === b2Res.data.booking.tokenCode && payload.peopleAhead === 0) {
        resolve(payload);
      }
    });
  });

  const c2NotifPromise = new Promise((resolve) => {
    sock2.on('notification:new', (notif) => {
      if (notif.type === 'queue_position_changed' || notif.type === 'turn_approaching') {
        resolve(notif);
      }
    });
  });

  // Customer 2 tries cancelling Customer 1's booking -> 403 Forbidden
  const forbiddenCancel = await api(`/api/bookings/${b1Res.data.booking.id}/cancel`, {
    method: 'POST',
    token: c2.token,
  });
  assert.equal(forbiddenCancel.status, 403);

  // Customer 1 cancels their own booking
  const cancelRes = await api(`/api/bookings/${b1Res.data.booking.id}/cancel`, {
    method: 'POST',
    token: c1.token,
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.booking.status, 'Cancelled');

  // Re-cancelling fails cleanly
  const recancel = await api(`/api/bookings/${b1Res.data.booking.id}/cancel`, {
    method: 'POST',
    token: c1.token,
  });
  assert.equal(recancel.status, 400);

  // Customer 2 receives real-time Socket.IO position update & notification
  const [updatedB2, notifB2] = await Promise.all([c2UpdatedPromise, c2NotifPromise]);
  assert.equal(updatedB2.peopleAhead, 0);
  assert.ok(notifB2.title);

  // Check Notifications API & isolation
  const c2NotifsRes = await api('/api/notifications', { token: c2.token });
  assert.equal(c2NotifsRes.status, 200);
  assert.ok(c2NotifsRes.data.unreadCount >= 1);

  const c1TriesC2Notif = await api(
    `/api/notifications/${c2NotifsRes.data.notifications[0].id}/read`,
    { method: 'PATCH', token: c1.token }
  );
  assert.equal(c1TriesC2Notif.status, 403);

  const c2ReadsOwn = await api(
    `/api/notifications/${c2NotifsRes.data.notifications[0].id}/read`,
    { method: 'PATCH', token: c2.token }
  );
  assert.equal(c2ReadsOwn.status, 200);
  assert.equal(c2ReadsOwn.data.notification.isRead, true);

  sock1.disconnect();
  sock2.disconnect();
});

test('Scheduled Slot Capacity, Cancellation Capacity Release & One-Time Signed QR Validation', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Rohan Joshi',
    email: 'rohan@example.com',
    phone: '+91 9822223333',
  });
  const c2 = await createVerifiedCustomer({
    name: 'Priya Nair',
    email: 'priya@example.com',
    phone: '+91 9844445555',
  });

  const tomorrowIST = getISTDateKeyOffset(1);
  const slotsRes = await api(
    `/api/businesses/biz-mercantile-bank/services/srv-loan/slots?date=${tomorrowIST}`
  );
  const slotId = slotsRes.data.slots[0].slotId;

  // Book free scheduled slot
  const bookRes = await api('/api/bookings', {
    method: 'POST',
    token: c1.token,
    body: {
      businessId: 'biz-mercantile-bank',
      serviceId: 'srv-loan',
      bookingType: 'scheduled',
      dateKey: tomorrowIST,
      slotId,
    },
  });
  assert.equal(bookRes.status, 201);
  assert.equal(bookRes.data.booking.status, 'Confirmed');
  assert.equal(bookRes.data.booking.bookingType, 'scheduled');

  // Verify slot bookedCount incremented in DB
  const slotsAfterBook = await api(
    `/api/businesses/biz-mercantile-bank/services/srv-loan/slots?date=${tomorrowIST}`
  );
  assert.equal(slotsAfterBook.data.slots[0].bookedCount, 1);

  // Retrieve QR code -> verify NO PII inside base64 payload & c2 cannot fetch c1's QR
  const c2QrForbidden = await api(`/api/bookings/${bookRes.data.booking.id}/qr`, {
    token: c2.token,
  });
  assert.equal(c2QrForbidden.status, 403);

  const qrRes = await api(`/api/bookings/${bookRes.data.booking.id}/qr`, {
    token: c1.token,
  });
  assert.equal(qrRes.status, 200);
  const qrToken = qrRes.data.qr.qrToken;
  const decodedPayload = JSON.parse(
    Buffer.from(qrToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(
      'utf8'
    )
  );
  assert.equal(decodedPayload.email, undefined);
  assert.equal(decodedPayload.phone, undefined);
  assert.equal(decodedPayload.customerName, undefined);

  // Cross-customer QR validate rejected
  const c2Validate = await api('/api/qr/validate', {
    method: 'POST',
    token: c2.token,
    body: { qrToken },
  });
  assert.equal(c2Validate.status, 403);

  // Valid one-time QR check-in passes
  const checkIn1 = await api('/api/qr/validate', {
    method: 'POST',
    token: c1.token,
    body: { qrToken, bookingId: bookRes.data.booking.id },
  });
  assert.equal(checkIn1.status, 200);
  assert.equal(checkIn1.data.booking.checkedIn, true);
  assert.ok(checkIn1.data.booking.checkedInAt);

  // Reuse of same QR fails cleanly (409 Conflict)
  const checkInReuse = await api('/api/qr/validate', {
    method: 'POST',
    token: c1.token,
    body: { qrToken },
  });
  assert.equal(checkInReuse.status, 409);

  // Public tracking hides customer PII when unauthenticated
  const publicTrack = await api(`/api/queue/track/${bookRes.data.booking.tokenCode}`);
  assert.equal(publicTrack.status, 200);
  assert.equal(publicTrack.data.isOwner, false);
  assert.equal(publicTrack.data.tracking.customerEmail, undefined);
  assert.equal(publicTrack.data.tracking.customerPhone, undefined);
  assert.equal(publicTrack.data.tracking.qrCodeData, undefined);

  // Cancel releases scheduled slot capacity
  const cancelSched = await api(`/api/bookings/${bookRes.data.booking.id}/cancel`, {
    method: 'POST',
    token: c1.token,
  });
  assert.equal(cancelSched.status, 200);

  const slotsAfterCancel = await api(
    `/api/businesses/biz-mercantile-bank/services/srv-loan/slots?date=${tomorrowIST}`
  );
  assert.equal(slotsAfterCancel.data.slots[0].bookedCount, 0);

  // Cancelled booking QR fails validation even if unused on another booking
  const bNew = await api('/api/bookings', {
    method: 'POST',
    token: c2.token,
    body: { businessId: 'biz-novatech', serviceId: 'srv-diag', bookingType: 'walk_in' },
  });
  await api(`/api/bookings/${bNew.data.booking.id}/cancel`, { method: 'POST', token: c2.token });
  const cancelledQrCheck = await api('/api/qr/validate', {
    method: 'POST',
    token: c2.token,
    body: { qrToken: bNew.data.booking.qrCodeData },
  });
  assert.equal(cancelledQrCheck.status, 400);
});

test('Customer Profile Update & Protected Field Guard', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Vikram Singh',
    email: 'vikram@example.com',
    phone: '+91 9899990000',
  });

  const roleForge = await api('/api/customer/profile', {
    method: 'PUT',
    token: c1.token,
    body: { role: 'admin' },
  });
  assert.equal(roleForge.status, 403);

  const updateRes = await api('/api/customer/profile', {
    method: 'PUT',
    token: c1.token,
    body: {
      name: 'Vikram S. Singh',
      city: 'Mumbai',
      address: 'Bandra Kurla Complex',
      preferences: { soundEnabled: false, volume: 65 },
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.user.name, 'Vikram S. Singh');
  assert.equal(updateRes.data.user.city, 'Mumbai');
  assert.equal(updateRes.data.user.role, 'customer');
  assert.equal(updateRes.data.user.preferences.soundEnabled, false);
});
