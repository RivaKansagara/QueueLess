import crypto from 'node:crypto';
import QRCode from 'qrcode';

const QR_PREFIX = 'QLQR1';

const getQrSigningSecret = () => {
  const secret = process.env.QR_SIGNING_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('QR_SIGNING_SECRET or JWT_SECRET environment variable is required.');
  }
  return secret;
};

const toBase64Url = (input) =>
  Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

const fromBase64Url = (input) => {
  const padded = String(input).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64').toString('utf8');
};

export const hashQrToken = (qrToken) =>
  crypto.createHash('sha256').update(String(qrToken || '')).digest('hex');

/**
 * Generates a tamper-resistant, non-guessable QR token without customer PII.
 */
export const createSignedQrToken = ({ bookingRef, tokenCode, businessSlug, dateKey }) => {
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = {
    v: 1,
    r: bookingRef,
    t: tokenCode,
    b: businessSlug,
    d: dateKey,
    n: nonce,
  };

  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', getQrSigningSecret())
    .update(encodedPayload)
    .digest('hex');

  const qrToken = `${QR_PREFIX}.${encodedPayload}.${signature}`;
  return {
    qrToken,
    qrNonce: nonce,
    qrTokenHash: hashQrToken(qrToken),
  };
};

/**
 * Verifies QR token structure and HMAC signature in constant time.
 */
export const verifySignedQrToken = (qrToken) => {
  const raw = String(qrToken || '').trim();
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== QR_PREFIX) {
    return { valid: false, reason: 'Invalid QR code format.' };
  }

  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return { valid: false, reason: 'Malformed QR token.' };
  }

  const expectedSig = crypto
    .createHmac('sha256', getQrSigningSecret())
    .update(encodedPayload)
    .digest('hex');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: 'QR signature verification failed.' };
  }

  try {
    const parsed = JSON.parse(fromBase64Url(encodedPayload));
    if (!parsed?.r || !parsed?.t || !parsed?.n) {
      return { valid: false, reason: 'Incomplete QR payload.' };
    }
    return { valid: true, payload: parsed, qrTokenHash: hashQrToken(raw) };
  } catch {
    return { valid: false, reason: 'Corrupted QR payload.' };
  }
};

export const generateQrDataUrl = async (qrToken) => {
  return QRCode.toDataURL(qrToken, {
    width: 240,
    margin: 2,
    color: {
      dark: '#14213D',
      light: '#FFFFFF',
    },
  });
};
