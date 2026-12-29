import crypto from 'node:crypto';
import Razorpay from 'razorpay';

let cachedClient = null;
let cachedKeySignature = '';
let testClientOverride = null;

const createConfigError = (message, statusCode = 500) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

/**
 * Read Razorpay credentials strictly from environment variables (never hardcoded).
 */
export const getRazorpayCredentials = () => {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  return { keyId, keySecret };
};

export const isRazorpayConfigured = () => {
  const { keyId, keySecret } = getRazorpayCredentials();
  return Boolean(keyId && keySecret);
};

export const hasActiveRazorpayGateway = () =>
  Boolean(testClientOverride || isRazorpayConfigured());

/**
 * Explicit opt-in Demo Payment Mode strictly for non-production development/testing.
 * Never automatically enabled in production regardless of DEMO_PAYMENT_MODE value.
 */
export const isDemoPaymentModeEnabled = () => {
  const nodeEnv = String(process.env.NODE_ENV || 'development').trim().toLowerCase();
  if (nodeEnv === 'production') {
    return false;
  }
  return String(process.env.DEMO_PAYMENT_MODE || '').trim().toLowerCase() === 'true';
};

/**
 * Return cached or freshly constructed Razorpay SDK instance.
 * Throws a clear configuration error when Test Mode keys are missing.
 */
export const getRazorpayClient = () => {
  if (testClientOverride) {
    return testClientOverride;
  }

  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    throw createConfigError(
      'Razorpay payment gateway is not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
      503
    );
  }

  const signature = `${keyId}:${keySecret.length}`;
  if (cachedClient && cachedKeySignature === signature) {
    return cachedClient;
  }

  cachedClient = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
  cachedKeySignature = signature;
  return cachedClient;
};

/**
 * Allow injecting a mock Razorpay client during automated tests without network calls.
 */
export const setRazorpayClientForTests = (client) => {
  testClientOverride = client;
};

/**
 * Cryptographically verify Razorpay Checkout signature using HMAC-SHA256 + timingSafeEqual.
 */
export const verifyRazorpaySignature = ({ orderId, paymentId, signature }) => {
  const { keySecret } = getRazorpayCredentials();
  if (!keySecret) {
    throw createConfigError(
      'Razorpay secret key is not configured. Please set RAZORPAY_KEY_SECRET in backend/.env.',
      503
    );
  }

  const cleanOrderId = String(orderId || '').trim();
  const cleanPaymentId = String(paymentId || '').trim();
  const cleanSignature = String(signature || '').trim();

  if (!cleanOrderId || !cleanPaymentId || !cleanSignature) {
    return false;
  }

  const expectedHex = crypto
    .createHmac('sha256', keySecret)
    .update(`${cleanOrderId}|${cleanPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(cleanSignature, 'hex');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};
