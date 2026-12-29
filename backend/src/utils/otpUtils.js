import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

/**
 * Generate a cryptographically secure 6-digit numeric OTP.
 */
export const generateNumericOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

/**
 * Hash a 6-digit OTP using bcryptjs so plain-text OTPs are never stored.
 */
export const hashOtp = async (otp) => {
  return bcrypt.hash(String(otp), 10);
};

/**
 * Verify a candidate OTP against a stored bcryptjs hash.
 */
export const verifyOtpHash = async (otp, otpHash) => {
  return bcrypt.compare(String(otp), otpHash);
};
