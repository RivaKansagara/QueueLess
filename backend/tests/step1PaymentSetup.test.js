import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/server.js';
import { User } from '../src/models/User.js';
import { Business } from '../src/models/Business.js';
import { Service } from '../src/models/Service.js';
import { Booking } from '../src/models/Booking.js';
import { Payment } from '../src/models/Payment.js';
import { serializeBookingForCustomer } from '../src/utils/queueEngine.js';
import {
  getRazorpayClient,
  isRazorpayConfigured,
  setRazorpayClientForTests,
  verifyRazorpaySignature,
} from '../src/config/razorpay.js';

let server;
let baseUrl;

before(async () => {
  const testDbUri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_step1_test';
  await mongoose.connect(testDbUri);

  // Sync Payment indexes so partialFilterExpression unique index is enforced in test DB
  await Payment.syncIndexes();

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
  await Promise.all([
    User.deleteMany({}),
    Business.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
  ]);
  await mongoose.disconnect();
});

beforeEach(async () => {
  setRazorpayClientForTests(null);
  await Promise.all([
    User.deleteMany({}),
    Business.deleteMany({}),
    Service.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
  ]);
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

test('Razorpay config rejects missing keys cleanly and verifies HMAC-SHA256 signatures accurately', () => {
  const prevKeyId = process.env.RAZORPAY_KEY_ID;
  const prevSecret = process.env.RAZORPAY_KEY_SECRET;

  try {
    process.env.RAZORPAY_KEY_ID = '';
    process.env.RAZORPAY_KEY_SECRET = '';

    assert.equal(isRazorpayConfigured(), false);
    assert.throws(() => getRazorpayClient(), /Razorpay payment gateway is not configured/i);
    assert.throws(
      () =>
        verifyRazorpaySignature({
          orderId: 'order_123',
          paymentId: 'pay_123',
          signature: 'abcd',
        }),
      /Razorpay secret key is not configured/i
    );

    // Temporarily supply ephemeral test secret in memory only to verify HMAC comparison
    const ephemeralSecret = crypto.randomBytes(16).toString('hex');
    process.env.RAZORPAY_KEY_ID = 'rzp_test_ephemeral_only';
    process.env.RAZORPAY_KEY_SECRET = ephemeralSecret;

    assert.equal(isRazorpayConfigured(), true);
    const validSig = crypto
      .createHmac('sha256', ephemeralSecret)
      .update('order_abc|pay_xyz')
      .digest('hex');

    assert.equal(
      verifyRazorpaySignature({
        orderId: 'order_abc',
        paymentId: 'pay_xyz',
        signature: validSig,
      }),
      true
    );
    assert.equal(
      verifyRazorpaySignature({
        orderId: 'order_abc',
        paymentId: 'pay_tampered',
        signature: validSig,
      }),
      false
    );
  } finally {
    process.env.RAZORPAY_KEY_ID = prevKeyId;
    process.env.RAZORPAY_KEY_SECRET = prevSecret;
  }
});

test('Payment schema partial unique index allows multiple unpaid attempts and blocks duplicate paid paymentId', async () => {
  const customerId = new mongoose.Types.ObjectId();
  const businessId = new mongoose.Types.ObjectId();
  const serviceId = new mongoose.Types.ObjectId();

  const baseDraft = {
    bookingType: 'walk_in',
    dateKey: '2026-12-21',
    counterId: 'c1',
    customerName: 'Riya Patel',
    customerPhone: '+91 98765 11111',
    customerEmail: 'riya@example.com',
  };

  // Two unpaid orders with razorpayPaymentId: null must NOT collide
  await Payment.create({
    receiptNumber: 'RCPT-1',
    customerId,
    businessId,
    serviceId,
    businessName: 'Test Clinic',
    serviceName: 'Consultation',
    amountInr: 500,
    amountPaise: 50000,
    razorpayOrderId: 'order_unpaid_1',
    razorpayPaymentId: null,
    status: 'failed',
    bookingDraft: baseDraft,
  });

  await Payment.create({
    receiptNumber: 'RCPT-2',
    customerId,
    businessId,
    serviceId,
    businessName: 'Test Clinic',
    serviceName: 'Consultation',
    amountInr: 500,
    amountPaise: 50000,
    razorpayOrderId: 'order_unpaid_2',
    razorpayPaymentId: null,
    status: 'cancelled',
    bookingDraft: baseDraft,
  });

  // Duplicate non-null razorpayPaymentId must be rejected by unique partial index
  await Payment.create({
    receiptNumber: 'RCPT-3',
    customerId,
    businessId,
    serviceId,
    businessName: 'Test Clinic',
    serviceName: 'Consultation',
    amountInr: 500,
    amountPaise: 50000,
    razorpayOrderId: 'order_paid_1',
    razorpayPaymentId: 'pay_unique_001',
    status: 'paid',
    bookingDraft: baseDraft,
  });

  await assert.rejects(
    () =>
      Payment.create({
        receiptNumber: 'RCPT-4',
        customerId,
        businessId,
        serviceId,
        businessName: 'Test Clinic',
        serviceName: 'Consultation',
        amountInr: 500,
        amountPaise: 50000,
        razorpayOrderId: 'order_paid_2',
        razorpayPaymentId: 'pay_unique_001',
        status: 'paid',
        bookingDraft: baseDraft,
      }),
    (err) => err?.code === 11000
  );
});

test('Booking backward-compatible payment defaults & Business Admin /api/admin/services fee CRUD + isolation', async () => {
  const passwordHash = await bcrypt.hash('AdminPass@2026', 10);

  const bizA = await Business.create({
    slug: 'biz-alpha',
    name: 'Alpha Care Clinic',
    category: 'healthcare',
    categoryLabel: 'Hospitals & Clinics',
    address: 'Mumbai',
    city: 'Mumbai',
    counters: [{ counterId: 'c1', name: 'Counter 1', service: 'OPD', staff: 'Dr. A', status: 'open' }],
    status: 'approved',
    isActive: true,
  });

  const bizB = await Business.create({
    slug: 'biz-beta',
    name: 'Beta Salon',
    category: 'salons',
    categoryLabel: 'Salons & Wellness',
    address: 'Pune',
    city: 'Pune',
    status: 'approved',
    isActive: true,
  });

  const foreignService = await Service.create({
    businessId: bizB._id,
    businessSlug: bizB.slug,
    slug: 'srv-cut',
    name: 'Hair Styling',
    durationMinutes: 30,
    feeAmount: 800,
    feeType: 'fixed',
    isActive: true,
  });

  // Verify serializeBookingForCustomer handles default Booking payment fields cleanly
  const sampleBooking = await Booking.create({
    bookingRef: 'BK-TEST-1',
    tokenCode: 'QL-ALP-101',
    customerId: new mongoose.Types.ObjectId(),
    businessId: bizA._id,
    businessSlug: bizA.slug,
    serviceId: foreignService._id,
    serviceSlug: foreignService.slug,
    bookingType: 'walk_in',
    dateKey: '2026-12-21',
    slotStartAt: new Date(),
    slotEndAt: new Date(Date.now() + 3600000),
    businessName: bizA.name,
    businessCategory: bizA.category,
    businessCategoryLabel: bizA.categoryLabel,
    serviceName: 'Free Triage',
    durationMinutes: 15,
    feeAmount: 0,
    feeType: 'free',
    customerName: 'Riya',
    customerPhone: '+91 98765 00000',
    customerEmail: 'riya@example.com',
    qrToken: 'qr-tok-1',
    qrTokenHash: 'qr-hash-1',
    qrNonce: 'nonce-1',
  });

  const serialized = serializeBookingForCustomer(sampleBooking);
  assert.equal(serialized.paymentStatus, 'not_required');
  assert.equal(serialized.isPaidService, false);
  assert.equal(serialized.amountPaid, 0);
  assert.equal(serialized.amountPaidFormatted, 'Free');

  await User.create({
    name: 'Admin Alpha',
    email: 'admin.alpha@example.com',
    role: 'business_admin',
    businessId: bizA._id,
    passwordHash,
    isVerified: true,
    isActive: true,
  });

  await User.create({
    name: 'Staff Alpha',
    email: 'staff.alpha@example.com',
    role: 'staff',
    businessId: bizA._id,
    passwordHash,
    isVerified: true,
    isActive: true,
  });

  const adminLogin = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'admin.alpha@example.com', password: 'AdminPass@2026' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  const staffLogin = await api('/api/auth/staff/login', {
    method: 'POST',
    body: { email: 'staff.alpha@example.com', password: 'AdminPass@2026' },
  });
  assert.equal(staffLogin.status, 200);

  // Staff cannot access /api/admin/services (403)
  const staffForbidden = await api('/api/admin/services', {
    token: staffLogin.data.token,
  });
  assert.equal(staffForbidden.status, 403);

  // Admin creates a paid service
  const createPaid = await api('/api/admin/services', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Specialist Cardiology OPD',
      description: 'ECG & consultation',
      durationMinutes: 20,
      feeType: 'fixed',
      feeAmount: 750,
    },
  });
  assert.equal(createPaid.status, 201);
  assert.equal(createPaid.data.service.feeAmount, 750);
  assert.equal(createPaid.data.service.isPaidService, true);
  assert.match(createPaid.data.service.feeFormatted, /₹\s*750/);

  // Admin creates a free service
  const createFree = await api('/api/admin/services', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Blood Pressure Screening',
      durationMinutes: 10,
      feeType: 'free',
      feeAmount: 999, // must normalize to 0 when feeType === 'free'
    },
  });
  assert.equal(createFree.status, 201);
  assert.equal(createFree.data.service.feeAmount, 0);
  assert.equal(createFree.data.service.isPaidService, false);

  // Admin updates paid service fee
  const updateFee = await api(`/api/admin/services/${createPaid.data.service.mongoId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { feeAmount: 950, feeType: 'fixed' },
  });
  assert.equal(updateFee.status, 200);
  assert.equal(updateFee.data.service.feeAmount, 950);

  // Invalid negative fee rejected
  const badFee = await api(`/api/admin/services/${createPaid.data.service.mongoId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { feeAmount: -100, feeType: 'fixed' },
  });
  assert.equal(badFee.status, 400);

  // Cross-business isolation: Admin A cannot update Business B's service (403)
  const crossBizAttempt = await api(`/api/admin/services/${foreignService._id.toString()}`, {
    method: 'PATCH',
    token: adminToken,
    body: { feeAmount: 10 },
  });
  assert.equal(crossBizAttempt.status, 403);

  // Admin list returns strictly Alpha's 2 services
  const listRes = await api('/api/admin/services', { token: adminToken });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.data.services.length, 2);
});
