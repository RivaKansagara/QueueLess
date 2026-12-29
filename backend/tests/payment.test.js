import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import 'dotenv/config';
import mongoose from 'mongoose';
import { createHttpServerWithSocket } from '../src/server.js';
import { User } from '../src/models/User.js';
import { Business } from '../src/models/Business.js';
import { Service } from '../src/models/Service.js';
import { Booking } from '../src/models/Booking.js';
import { Notification } from '../src/models/Notification.js';
import { QueueCounter } from '../src/models/QueueCounter.js';
import { Payment } from '../src/models/Payment.js';
import { ensureBusinessesSeeded, resetSeedCacheForTests } from '../src/seed/seedBusinesses.js';
import { signAuthToken } from '../src/utils/tokenUtils.js';
import { getISTDateKeyOffset } from '../src/utils/dateTimeUtils.js';
import { isDemoPaymentModeEnabled, setRazorpayClientForTests } from '../src/config/razorpay.js';

let httpServer;
let baseUrl;
let prevKeyId;
let prevKeySecret;
let prevDemoMode;
let prevNodeEnv;
let ephemeralTestSecret;

const mockOrders = new Map();
const mockPayments = new Map();
let captureCalls = [];
let mockCaptureBehavior = null;

const signRazorpayPayload = (orderId, paymentId, secret = ephemeralTestSecret) =>
  crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

const createVerifiedCustomer = async ({ name, email, phone }) => {
  const user = await User.create({
    name,
    email,
    phone,
    isVerified: true,
    isActive: true,
    role: 'customer',
  });
  return { user, token: signAuthToken(user) };
};

before(async () => {
  prevKeyId = process.env.RAZORPAY_KEY_ID;
  prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
  prevDemoMode = process.env.DEMO_PAYMENT_MODE;
  prevNodeEnv = process.env.NODE_ENV;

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
  process.env.RAZORPAY_KEY_ID = prevKeyId;
  process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
  process.env.DEMO_PAYMENT_MODE = prevDemoMode;
  process.env.NODE_ENV = prevNodeEnv;
  setRazorpayClientForTests(null);

  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await Promise.all([
    User.deleteMany({}),
    Business.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    Notification.deleteMany({}),
    QueueCounter.deleteMany({}),
    Payment.deleteMany({}),
  ]);
  await mongoose.disconnect();
});

beforeEach(async () => {
  mockOrders.clear();
  mockPayments.clear();
  captureCalls = [];
  mockCaptureBehavior = null;
  ephemeralTestSecret = crypto.randomBytes(16).toString('hex');
  process.env.RAZORPAY_KEY_ID = 'rzp_test_ephemeral_only';
  process.env.RAZORPAY_KEY_SECRET = ephemeralTestSecret;
  process.env.DEMO_PAYMENT_MODE = 'false';
  process.env.NODE_ENV = 'test';

  let seq = 0;
  setRazorpayClientForTests({
    orders: {
      async create(payload) {
        seq += 1;
        const order = {
          id: `order_mock_${Date.now()}_${seq}`,
          amount: payload.amount,
          currency: payload.currency,
          receipt: payload.receipt,
          payment_capture: payload.payment_capture,
          status: 'created',
        };
        mockOrders.set(order.id, order);
        return order;
      },
    },
    payments: {
      async fetch(paymentId) {
        const record = mockPayments.get(paymentId);
        if (!record) {
          throw new Error('Payment not found on mock Razorpay');
        }
        return record;
      },
      async capture(paymentId, amount, currency) {
        captureCalls.push({ paymentId, amount, currency });
        if (typeof mockCaptureBehavior === 'function') {
          return mockCaptureBehavior({ paymentId, amount, currency });
        }
        const record = mockPayments.get(paymentId);
        if (!record) {
          throw new Error('Payment not found on mock Razorpay');
        }
        const captured = { ...record, status: 'captured', amount, currency };
        mockPayments.set(paymentId, captured);
        return captured;
      },
    },
  });

  await Promise.all([
    User.deleteMany({}),
    Business.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    Notification.deleteMany({}),
    QueueCounter.deleteMany({}),
    Payment.deleteMany({}),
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
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  return { status: res.status, data };
};

test('Paid services reject direct unpaid /api/bookings, and missing Razorpay keys fail cleanly with 503', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Aarav Shah',
    email: 'aarav.pay1@example.com',
    phone: '+91 98765 10001',
  });

  // Unpaid booking for paid service (srv-gp ₹500) must be blocked (402)
  const unpaidRes = await api('/api/bookings', {
    method: 'POST',
    token: c1.token,
    body: {
      businessId: 'biz-apex-health',
      serviceId: 'srv-gp',
      bookingType: 'walk_in',
    },
  });
  assert.equal(unpaidRes.status, 402);
  assert.equal(unpaidRes.data.code, 'PAYMENT_REQUIRED');
  assert.equal(await Booking.countDocuments({}), 0);

  // Free service (srv-cash) still works directly without Razorpay
  const freeRes = await api('/api/bookings', {
    method: 'POST',
    token: c1.token,
    body: {
      businessId: 'biz-mercantile-bank',
      serviceId: 'srv-cash',
      bookingType: 'walk_in',
    },
  });
  assert.equal(freeRes.status, 201);
  assert.equal(freeRes.data.booking.paymentStatus, 'not_required');

  // Create-order rejects free services cleanly (400)
  const freeOrderRes = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: {
      businessId: 'biz-mercantile-bank',
      serviceId: 'srv-loan',
      bookingType: 'walk_in',
    },
  });
  assert.equal(freeOrderRes.status, 400);

  // Missing Razorpay env keys return 503 cleanly without dummy credentials
  setRazorpayClientForTests(null);
  process.env.RAZORPAY_KEY_ID = '';
  process.env.RAZORPAY_KEY_SECRET = '';
  const noKeysOrder = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: {
      businessId: 'biz-apex-health',
      serviceId: 'srv-gp',
      bookingType: 'walk_in',
    },
  });
  assert.equal(noKeysOrder.status, 503);
  assert.match(noKeysOrder.data.message, /Razorpay payment gateway is not configured/i);
});

test('End-to-end Razorpay order -> verification -> idempotent booking confirmation -> payment history & isolation', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Diya Kulkarni',
    email: 'diya@example.com',
    phone: '+91 98765 20001',
  });
  const c2 = await createVerifiedCustomer({
    name: 'Nikhil Rao',
    email: 'nikhil@example.com',
    phone: '+91 98765 20002',
  });

  const tomorrowIST = getISTDateKeyOffset(1);
  const slotsRes = await api(
    `/api/businesses/biz-aura-spa/services/srv-hair/slots?date=${tomorrowIST}`
  );
  const chosenSlotId = slotsRes.data.slots[0].slotId;

  // Step 1: Create Razorpay order for paid scheduled service (srv-hair ₹950)
  // Client passes bogus amount to prove server calculates INR fee strictly from Service.feeAmount
  const orderRes = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: {
      businessId: 'biz-aura-spa',
      serviceId: 'srv-hair',
      bookingType: 'scheduled',
      dateKey: tomorrowIST,
      slotId: chosenSlotId,
      amountInr: 1,
    },
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.amountInr, 950);
  assert.equal(orderRes.data.order.amountPaise, 95000);
  assert.equal(orderRes.data.order.currency, 'INR');
  assert.equal(orderRes.data.order.keyId, 'rzp_test_ephemeral_only');
  assert.equal(await Booking.countDocuments({}), 0, 'No booking created before payment verification');

  const { orderId, receiptNumber } = orderRes.data.order;
  const rzpPaymentId = 'pay_mock_valid_001';
  mockPayments.set(rzpPaymentId, {
    id: rzpPaymentId,
    order_id: orderId,
    amount: 95000,
    currency: 'INR',
    status: 'captured',
    method: 'upi',
  });

  const validSignature = signRazorpayPayload(orderId, rzpPaymentId);

  // Cross-customer verification rejected (403)
  const crossVerify = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c2.token,
    body: {
      razorpay_order_id: orderId,
      razorpay_payment_id: rzpPaymentId,
      razorpay_signature: validSignature,
    },
  });
  assert.equal(crossVerify.status, 403);
  assert.equal(await Booking.countDocuments({}), 0);

  // Concurrent double-submit of verify-and-book -> produces EXACTLY 1 booking and 1 token
  const [v1, v2] = await Promise.all([
    api('/api/payments/verify-and-book', {
      method: 'POST',
      token: c1.token,
      body: {
        razorpay_order_id: orderId,
        razorpay_payment_id: rzpPaymentId,
        razorpay_signature: validSignature,
      },
    }),
    api('/api/payments/verify-and-book', {
      method: 'POST',
      token: c1.token,
      body: {
        razorpay_order_id: orderId,
        razorpay_payment_id: rzpPaymentId,
        razorpay_signature: validSignature,
      },
    }),
  ]);

  const vStatuses = [v1.status, v2.status].sort();
  assert.deepEqual(vStatuses, [200, 201]);
  const primaryVerify = v1.status === 201 ? v1 : v2;
  const idempotentVerify = v1.status === 200 ? v1 : v2;

  assert.equal(idempotentVerify.data.alreadyConfirmed, true);
  assert.equal(primaryVerify.data.booking.id, idempotentVerify.data.booking.id);
  assert.equal(primaryVerify.data.booking.tokenCode, idempotentVerify.data.booking.tokenCode);
  assert.equal(primaryVerify.data.booking.paymentStatus, 'paid');
  assert.equal(primaryVerify.data.booking.amountPaid, 950);
  assert.equal(primaryVerify.data.payment.paymentMethod, 'upi');
  assert.equal(primaryVerify.data.payment.razorpaySignatureVerified, true);
  assert.equal(await Booking.countDocuments({ customerId: c1.user._id }), 1);

  // Customer payment history & receipt API work and enforce isolation
  const myPayments = await api('/api/payments/my', { token: c1.token });
  assert.equal(myPayments.status, 200);
  assert.equal(myPayments.data.payments.length, 1);
  assert.equal(myPayments.data.summary.paidCount, 1);
  assert.equal(myPayments.data.summary.totalAmountPaidInr, 950);
  assert.equal(myPayments.data.payments[0].tokenCode, primaryVerify.data.booking.tokenCode);

  const c1Receipt = await api(`/api/payments/${receiptNumber}/receipt`, { token: c1.token });
  assert.equal(c1Receipt.status, 200);
  assert.equal(c1Receipt.data.receipt.razorpayPaymentId, rzpPaymentId);

  const c2ForbiddenReceipt = await api(`/api/payments/${receiptNumber}/receipt`, {
    token: c2.token,
  });
  assert.equal(c2ForbiddenReceipt.status, 403);
});

test('Signature tampering, payment/order mismatch, failed & cancelled checkout handling, and post-payment conflict guard', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Meera Joshi',
    email: 'meera.fail@example.com',
    phone: '+91 98765 30001',
  });

  // 1. Tampered signature -> rejected 400, marked failed, zero bookings created
  const order1 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  const oid1 = order1.data.order.orderId;
  const badVerify = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: oid1,
      razorpay_payment_id: 'pay_bad_sig',
      razorpay_signature: 'deadbeef'.repeat(8),
    },
  });
  assert.equal(badVerify.status, 400);
  assert.equal(await Booking.countDocuments({}), 0);
  const p1 = await Payment.findOne({ razorpayOrderId: oid1 });
  assert.equal(p1.status, 'failed');

  // 2. Payment belonging to a DIFFERENT Razorpay order -> rejected 400
  const order2 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  const oid2 = order2.data.order.orderId;
  const pidWrongOrder = 'pay_wrong_order_002';
  mockPayments.set(pidWrongOrder, {
    id: pidWrongOrder,
    order_id: 'order_completely_different',
    amount: 50000,
    currency: 'INR',
    status: 'captured',
    method: 'card',
  });
  const mismatchRes = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: oid2,
      razorpay_payment_id: pidWrongOrder,
      razorpay_signature: signRazorpayPayload(oid2, pidWrongOrder),
    },
  });
  assert.equal(mismatchRes.status, 400);
  assert.equal(await Booking.countDocuments({}), 0);

  // 3. Cancelled checkout marked cleanly without creating booking
  const order3 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  const cancelRes = await api(`/api/payments/${order3.data.order.orderId}/mark-failed`, {
    method: 'POST',
    token: c1.token,
    body: { status: 'cancelled', reason: 'Customer closed Razorpay checkout window' },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.payment.status, 'cancelled');
  assert.equal(await Booking.countDocuments({}), 0);

  // 4. Post-payment duplicate conflict safety (two orders for same customer & service, both paid -> 2nd flagged refund_required, only 1 booking)
  const orderA = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  const orderB = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });

  const payA = 'pay_race_A';
  const payB = 'pay_race_B';
  mockPayments.set(payA, {
    id: payA,
    order_id: orderA.data.order.orderId,
    amount: 50000,
    currency: 'INR',
    status: 'captured',
    method: 'netbanking',
  });
  mockPayments.set(payB, {
    id: payB,
    order_id: orderB.data.order.orderId,
    amount: 50000,
    currency: 'INR',
    status: 'captured',
    method: 'upi',
  });

  const confirmA = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: orderA.data.order.orderId,
      razorpay_payment_id: payA,
      razorpay_signature: signRazorpayPayload(orderA.data.order.orderId, payA),
    },
  });
  assert.equal(confirmA.status, 201);

  const confirmB = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: orderB.data.order.orderId,
      razorpay_payment_id: payB,
      razorpay_signature: signRazorpayPayload(orderB.data.order.orderId, payB),
    },
  });
  assert.equal(confirmB.status, 409);
  assert.equal(confirmB.data.refundRequired, true);
  assert.equal(await Booking.countDocuments({ customerId: c1.user._id }), 1);

  // Paid order cannot be overwritten via mark-failed
  const cannotFailPaid = await api(`/api/payments/${orderA.data.order.orderId}/mark-failed`, {
    method: 'POST',
    token: c1.token,
    body: { status: 'failed' },
  });
  assert.equal(cannotFailPaid.status, 409);
});

test('Authorized-only payments are never confirmed until explicitly captured, with idempotent capture & pre-capture conflict safety', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Sanjay Kapoor',
    email: 'sanjay.cap@example.com',
    phone: '+91 98765 40001',
  });

  // 1. Order creation enables automatic capture flag
  const order1 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  const oid1 = order1.data.order.orderId;
  assert.equal(mockOrders.get(oid1).payment_capture, 1);

  // 2. Authorized payment whose capture FAILS -> must NOT confirm booking or mark paid
  const pidFailCap = 'pay_auth_fail_cap';
  mockPayments.set(pidFailCap, {
    id: pidFailCap,
    order_id: oid1,
    amount: 50000,
    currency: 'INR',
    status: 'authorized',
    method: 'card',
  });
  mockCaptureBehavior = async () => {
    throw new Error('Bank capture timeout');
  };

  const failCapRes = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: oid1,
      razorpay_payment_id: pidFailCap,
      razorpay_signature: signRazorpayPayload(oid1, pidFailCap),
    },
  });
  assert.equal(failCapRes.status, 502);
  assert.equal(await Booking.countDocuments({}), 0);
  assert.equal((await Payment.findOne({ razorpayOrderId: oid1 })).status, 'failed');

  // 3. Authorized payment where capture returns non-captured status -> must NOT confirm booking
  const order2 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  const oid2 = order2.data.order.orderId;
  const pidStillAuth = 'pay_still_auth';
  mockPayments.set(pidStillAuth, {
    id: pidStillAuth,
    order_id: oid2,
    amount: 50000,
    currency: 'INR',
    status: 'authorized',
    method: 'card',
  });
  mockCaptureBehavior = async () => ({ ...mockPayments.get(pidStillAuth), status: 'authorized' });

  const stillAuthRes = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: oid2,
      razorpay_payment_id: pidStillAuth,
      razorpay_signature: signRazorpayPayload(oid2, pidStillAuth),
    },
  });
  assert.equal(stillAuthRes.status, 402);
  assert.equal(await Booking.countDocuments({}), 0);
  assert.equal((await Payment.findOne({ razorpayOrderId: oid2 })).status, 'failed');

  // 4. Concurrent double-submit on authorized payment -> capture called ONCE, exact 1 booking created
  mockCaptureBehavior = null;
  captureCalls = [];
  const order3 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-gp', bookingType: 'walk_in' },
  });
  const oid3 = order3.data.order.orderId;
  const pidConcurrentAuth = 'pay_auth_concurrent';
  mockPayments.set(pidConcurrentAuth, {
    id: pidConcurrentAuth,
    order_id: oid3,
    amount: 50000,
    currency: 'INR',
    status: 'authorized',
    method: 'upi',
  });

  const [cRes1, cRes2] = await Promise.all([
    api('/api/payments/verify-and-book', {
      method: 'POST',
      token: c1.token,
      body: {
        razorpay_order_id: oid3,
        razorpay_payment_id: pidConcurrentAuth,
        razorpay_signature: signRazorpayPayload(oid3, pidConcurrentAuth),
      },
    }),
    api('/api/payments/verify-and-book', {
      method: 'POST',
      token: c1.token,
      body: {
        razorpay_order_id: oid3,
        razorpay_payment_id: pidConcurrentAuth,
        razorpay_signature: signRazorpayPayload(oid3, pidConcurrentAuth),
      },
    }),
  ]);
  assert.deepEqual([cRes1.status, cRes2.status].sort(), [200, 201]);
  assert.equal(captureCalls.length, 1, 'Authorized payment must be captured at most once');
  assert.equal(await Booking.countDocuments({ customerId: c1.user._id }), 1);

  // 5. Authorized payment on conflicting duplicate active booking -> aborts BEFORE capturing funds
  captureCalls = [];
  const order4 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-cardio', bookingType: 'walk_in' },
  });
  // Create a direct paid booking on srv-cardio first or verify conflict after another order
  const order5 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-cardio', bookingType: 'walk_in' },
  });

  const pidCardioFirst = 'pay_cardio_1';
  mockPayments.set(pidCardioFirst, {
    id: pidCardioFirst,
    order_id: order4.data.order.orderId,
    amount: 150000,
    currency: 'INR',
    status: 'captured',
    method: 'netbanking',
  });
  const okCardio = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: order4.data.order.orderId,
      razorpay_payment_id: pidCardioFirst,
      razorpay_signature: signRazorpayPayload(order4.data.order.orderId, pidCardioFirst),
    },
  });
  assert.equal(okCardio.status, 201);

  const pidCardioSecondAuth = 'pay_cardio_2_auth';
  mockPayments.set(pidCardioSecondAuth, {
    id: pidCardioSecondAuth,
    order_id: order5.data.order.orderId,
    amount: 150000,
    currency: 'INR',
    status: 'authorized',
    method: 'card',
  });
  const preCaptureAbort = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: order5.data.order.orderId,
      razorpay_payment_id: pidCardioSecondAuth,
      razorpay_signature: signRazorpayPayload(order5.data.order.orderId, pidCardioSecondAuth),
    },
  });
  assert.equal(preCaptureAbort.status, 409);
  assert.equal(preCaptureAbort.data.refundRequired, false);
  assert.equal(captureCalls.length, 0, 'Must NOT capture authorized funds when conflict exists');
  assert.equal((await Payment.findOne({ razorpayOrderId: order5.data.order.orderId })).status, 'failed');

  // 6. 'This payment has already been captured' race on authorized fetch -> re-fetches captured payment safely
  const order6 = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-aura-spa', serviceId: 'srv-hair', bookingType: 'walk_in' },
  });
  const pidRaceCap = 'pay_already_captured_race';
  mockPayments.set(pidRaceCap, {
    id: pidRaceCap,
    order_id: order6.data.order.orderId,
    amount: 95000,
    currency: 'INR',
    status: 'authorized',
    method: 'upi',
  });
  mockCaptureBehavior = async () => {
    mockPayments.set(pidRaceCap, {
      ...mockPayments.get(pidRaceCap),
      status: 'captured',
    });
    const e = new Error('This payment has already been captured');
    e.error = { description: 'This payment has already been captured' };
    throw e;
  };
  const raceCapRes = await api('/api/payments/verify-and-book', {
    method: 'POST',
    token: c1.token,
    body: {
      razorpay_order_id: order6.data.order.orderId,
      razorpay_payment_id: pidRaceCap,
      razorpay_signature: signRazorpayPayload(order6.data.order.orderId, pidRaceCap),
    },
  });
  assert.equal(raceCapRes.status, 201);
  assert.equal(raceCapRes.data.booking.paymentStatus, 'paid');
});

test('Demo Payment Mode is strictly opt-in in dev/test and NEVER active in production', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Demo Guard Customer',
    email: 'demoguard@example.com',
    phone: '+91 9876543255',
  });

  setRazorpayClientForTests(null);
  process.env.RAZORPAY_KEY_ID = '';
  process.env.RAZORPAY_KEY_SECRET = '';

  // 1. Disabled by default (DEMO_PAYMENT_MODE=false)
  process.env.NODE_ENV = 'development';
  process.env.DEMO_PAYMENT_MODE = 'false';
  assert.equal(isDemoPaymentModeEnabled(), false);

  const disabledOrder = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-cardio', bookingType: 'walk_in' },
  });
  assert.equal(disabledOrder.status, 503);

  const disabledConfirm = await api('/api/payments/demo/confirm', {
    method: 'POST',
    token: c1.token,
    body: { orderId: 'demo_order_nonexistent', paymentMethod: 'upi' },
  });
  assert.equal(disabledConfirm.status, 403);

  // 2. Production safeguard: even if DEMO_PAYMENT_MODE=true, NEVER enabled in production
  process.env.NODE_ENV = 'production';
  process.env.DEMO_PAYMENT_MODE = 'true';
  assert.equal(isDemoPaymentModeEnabled(), false);

  const prodOrder = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-cardio', bookingType: 'walk_in' },
  });
  assert.equal(prodOrder.status, 503);

  const prodConfirm = await api('/api/payments/demo/confirm', {
    method: 'POST',
    token: c1.token,
    body: { orderId: 'demo_order_nonexistent', paymentMethod: 'upi' },
  });
  assert.equal(prodConfirm.status, 403);
});

test('End-to-end DB-driven Demo Payment stores real MongoDB Payment + Booking, enforces idempotency, failure/cancel & isolation', async () => {
  const c1 = await createVerifiedCustomer({
    name: 'Demo Buyer',
    email: 'demobuyer@example.com',
    phone: '+91 9876543266',
  });
  const c2 = await createVerifiedCustomer({
    name: 'Other Demo User',
    email: 'demoother@example.com',
    phone: '+91 9876543267',
  });

  setRazorpayClientForTests(null);
  process.env.RAZORPAY_KEY_ID = '';
  process.env.RAZORPAY_KEY_SECRET = '';
  process.env.NODE_ENV = 'development';
  process.env.DEMO_PAYMENT_MODE = 'true';
  assert.equal(isDemoPaymentModeEnabled(), true);

  // 1. Direct unpaid booking on paid service still rejected even in Demo Mode
  const unpaid = await api('/api/bookings', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-cardio', bookingType: 'walk_in' },
  });
  assert.equal(unpaid.status, 402);

  // 2. Create Demo Order -> fee computed dynamically from MongoDB Service (1500 INR for srv-cardio; bogus frontend amountInr ignored)
  const orderRes = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-apex-health', serviceId: 'srv-cardio', bookingType: 'walk_in', amountInr: 1 },
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.data.order.mode, 'demo');
  assert.equal(orderRes.data.order.amountInr, 1500);
  assert.equal(orderRes.data.order.amountPaise, 150000);
  assert.equal(orderRes.data.order.keyId, null);

  const demoOrderId = orderRes.data.order.orderId;
  const dbDraftPayment = await Payment.findOne({ razorpayOrderId: demoOrderId });
  assert.equal(dbDraftPayment.paymentGateway, 'demo');
  assert.equal(dbDraftPayment.status, 'created');
  assert.equal(dbDraftPayment.bookingId, null);

  // 3. Cross-customer cannot confirm c1's demo order
  const crossConfirm = await api('/api/payments/demo/confirm', {
    method: 'POST',
    token: c2.token,
    body: { orderId: demoOrderId, paymentMethod: 'upi' },
  });
  assert.equal(crossConfirm.status, 403);

  // 4. Customer confirms demo payment -> updates BOTH Payment & Booking in MongoDB
  const confirmRes = await api('/api/payments/demo/confirm', {
    method: 'POST',
    token: c1.token,
    body: { orderId: demoOrderId, paymentMethod: 'card' },
  });
  assert.equal(confirmRes.status, 201);
  assert.equal(confirmRes.data.mode, 'demo');
  assert.equal(confirmRes.data.booking.paymentStatus, 'paid');
  assert.equal(confirmRes.data.booking.amountPaid, 1500);
  assert.equal(confirmRes.data.payment.paymentGateway, 'demo');
  assert.equal(confirmRes.data.payment.paymentMethod, 'card');
  assert.equal(confirmRes.data.payment.status, 'paid');

  // Verify raw MongoDB documents directly
  const savedPayment = await Payment.findOne({ razorpayOrderId: demoOrderId });
  const savedBooking = await Booking.findById(savedPayment.bookingId);
  assert.ok(savedBooking, 'Booking must exist in MongoDB');
  assert.equal(savedPayment.status, 'paid');
  assert.equal(savedPayment.customerId.toString(), c1.user._id.toString());
  assert.equal(savedPayment.tokenCode, savedBooking.tokenCode);
  assert.equal(savedBooking.paymentId.toString(), savedPayment._id.toString());
  assert.equal(savedBooking.paymentStatus, 'paid');
  assert.ok(savedPayment.paidAt instanceof Date);

  // 5. Idempotent retry returns same booking + payment without creating duplicate token
  const retryConfirm = await api('/api/payments/demo/confirm', {
    method: 'POST',
    token: c1.token,
    body: { orderId: demoOrderId, paymentMethod: 'card' },
  });
  assert.equal(retryConfirm.status, 200);
  assert.equal(retryConfirm.data.alreadyConfirmed, true);
  assert.equal(retryConfirm.data.booking.tokenCode, savedBooking.tokenCode);
  assert.equal(await Booking.countDocuments({ customerId: c1.user._id }), 1);

  // 6. Payment History & Receipt & Bookings APIs return live MongoDB data (strictly isolated)
  const [historyRes, receiptRes, bookingsRes, otherHistoryRes] = await Promise.all([
    api('/api/payments/my', { token: c1.token }),
    api(`/api/payments/${savedPayment._id}/receipt`, { token: c1.token }),
    api('/api/bookings/my', { token: c1.token }),
    api('/api/payments/my', { token: c2.token }),
  ]);
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.data.payments.length, 1);
  assert.equal(historyRes.data.payments[0].tokenCode, savedBooking.tokenCode);
  assert.equal(receiptRes.status, 200);
  assert.equal(receiptRes.data.receipt.paymentGateway, 'demo');
  assert.equal(bookingsRes.status, 200);
  assert.equal(bookingsRes.data.bookings[0].paymentStatus, 'paid');
  assert.equal(otherHistoryRes.data.payments.length, 0);

  // 7. Failed demo payment recorded in MongoDB without booking, and cannot later be confirmed
  const failOrderRes = await api('/api/payments/create-order', {
    method: 'POST',
    token: c1.token,
    body: { businessId: 'biz-aura-spa', serviceId: 'srv-hair', bookingType: 'walk_in' },
  });
  assert.equal(failOrderRes.status, 201);
  const failOrderId = failOrderRes.data.order.orderId;

  const markFail = await api(`/api/payments/${failOrderId}/mark-failed`, {
    method: 'POST',
    token: c1.token,
    body: { status: 'failed', code: 'DEMO_SIMULATED_FAILURE', description: 'Declined in demo test' },
  });
  assert.equal(markFail.status, 200);
  assert.equal((await Payment.findOne({ razorpayOrderId: failOrderId })).status, 'failed');

  const confirmAfterFail = await api('/api/payments/demo/confirm', {
    method: 'POST',
    token: c1.token,
    body: { orderId: failOrderId, paymentMethod: 'upi' },
  });
  assert.equal(confirmAfterFail.status, 409);
});
