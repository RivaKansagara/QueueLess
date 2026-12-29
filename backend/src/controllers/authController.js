import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { OtpToken } from '../models/OtpToken.js';
import { sendOtpEmail } from '../config/mailer.js';
import { generateNumericOtp, hashOtp, verifyOtpHash } from '../utils/otpUtils.js';
import { signAuthToken } from '../utils/tokenUtils.js';
import {
  normalizeEmail,
  isValidEmail,
  isValidName,
  isValidPhone,
  isValidOtpFormat,
  isValidPassword,
} from '../utils/validators.js';

const getOtpConfig = () => ({
  expiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES || 5),
  cooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60),
  maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
  maxResends: Number(process.env.OTP_MAX_RESENDS_PER_WINDOW || 5),
});

const getCooldownRemaining = (lastSentAt, cooldownSeconds) => {
  if (!lastSentAt) return 0;
  const elapsedSeconds = Math.floor((Date.now() - new Date(lastSentAt).getTime()) / 1000);
  return Math.max(0, cooldownSeconds - elapsedSeconds);
};

const hashResetToken = (token) =>
  crypto.createHash('sha256').update(String(token || '')).digest('hex');

const verifyResetTokenMatch = (candidateToken, expectedHash) => {
  if (!candidateToken || !expectedHash) return false;
  const candidateBuf = Buffer.from(hashResetToken(candidateToken), 'hex');
  const expectedBuf = Buffer.from(String(expectedHash), 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
};

/**
 * Shared OTP verification guard for both registration and password reset flows.
 * Validates existence, consumption state, expiration, attempt limit, and bcrypt hash.
 */
const verifyStoredOtp = async ({
  email,
  purpose,
  otp,
  missingMessage,
  expiredMessage,
}) => {
  const otpDoc = await OtpToken.findOne({ email, purpose });
  if (!otpDoc) {
    return { status: 400, message: missingMessage, field: 'otp' };
  }

  if (purpose === 'reset_password' && otpDoc.verifiedForReset) {
    return {
      status: 400,
      message: 'This verification code has already been used. Please request a new OTP.',
      field: 'otp',
    };
  }

  if (otpDoc.expiresAt.getTime() < Date.now()) {
    await OtpToken.deleteOne({ _id: otpDoc._id });
    return { status: 400, message: expiredMessage, field: 'otp' };
  }

  const { maxAttempts } = getOtpConfig();
  if (otpDoc.attempts >= maxAttempts) {
    return {
      status: 429,
      message: 'Maximum OTP attempts exceeded. Please request a new verification code.',
      field: 'otp',
    };
  }

  const isMatch = await verifyOtpHash(otp, otpDoc.otpHash);
  if (!isMatch) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    const remaining = Math.max(0, maxAttempts - otpDoc.attempts);
    return {
      status: 400,
      message:
        remaining > 0
          ? `Invalid verification code. ${remaining} attempt(s) remaining.`
          : 'Invalid verification code. Maximum attempts reached; please request a new code.',
      field: 'otp',
    };
  }

  return { otpDoc };
};

/**
 * POST /api/auth/register/request-otp
 * Validates signup fields (including password + confirmPassword), prevents duplicate email registration,
 * hashes both password and 6-digit OTP without creating an active User first, and emails the OTP.
 */
export const requestRegisterOtp = async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    const phone = String(req.body?.phone || '').trim();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!isValidName(name)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid full name (at least 2 characters).',
        field: 'fullName',
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
        field: 'email',
      });
    }

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number is required.',
        field: 'phone',
      });
    }

    if (!isValidPhone(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid mobile number.',
        field: 'phone',
      });
    }

    if (!isValidPassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
        field: 'password',
      });
    }

    if (confirmPassword !== password) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.',
        field: 'confirmPassword',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser && (existingUser.isVerified || existingUser.role !== 'customer')) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please sign in instead.',
        field: 'email',
      });
    }

    const { expiryMinutes, cooldownSeconds } = getOtpConfig();
    const existingOtp = await OtpToken.findOne({ email, purpose: 'register' });
    if (existingOtp) {
      const waitSeconds = getCooldownRemaining(existingOtp.lastSentAt, cooldownSeconds);
      if (waitSeconds > 0) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${waitSeconds}s before requesting another verification code.`,
          retryAfterSeconds: waitSeconds,
        });
      }
    }

    const [otp, passwordHash] = await Promise.all([
      Promise.resolve(generateNumericOtp()),
      bcrypt.hash(password, 10),
    ]);
    const otpHash = await hashOtp(otp);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

    await OtpToken.findOneAndUpdate(
      { email, purpose: 'register' },
      {
        email,
        purpose: 'register',
        otpHash,
        pendingProfile: { name, phone, passwordHash },
        verifiedForReset: false,
        resetTokenHash: null,
        attempts: 0,
        resendCount: 0,
        lastSentAt: now,
        expiresAt,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await sendOtpEmail({ to: email, name, otp, purpose: 'register' });

    return res.status(200).json({
      success: true,
      message: `A 6-digit verification code has been sent to ${email}.`,
      expiresInSeconds: expiryMinutes * 60,
      cooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/register/verify-otp
 * Verifies the 6-digit registration OTP, stores the pre-hashed password on the verified User in MongoDB,
 * and deletes the OTP record without generating an authenticated session or JWT.
 */
export const verifyRegisterOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || '').trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Valid email address is required.',
      });
    }

    if (!isValidOtpFormat(otp)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter all 6 digits of the verification code.',
        field: 'otp',
      });
    }

    const verification = await verifyStoredOtp({
      email,
      purpose: 'register',
      otp,
      missingMessage: 'No active registration verification found. Please request a new OTP.',
      expiredMessage: 'Verification code has expired. Please request a new OTP.',
    });

    if (verification.status) {
      return res.status(verification.status).json({
        success: false,
        message: verification.message,
        field: verification.field,
      });
    }

    const { otpDoc } = verification;
    if (!otpDoc.pendingProfile?.passwordHash) {
      await OtpToken.deleteOne({ _id: otpDoc._id });
      return res.status(400).json({
        success: false,
        message: 'Registration session expired. Please submit your registration details again.',
        field: 'otp',
      });
    }

    let user = await User.findOne({ email });
    if (user && (user.isVerified || user.role !== 'customer')) {
      await OtpToken.deleteOne({ _id: otpDoc._id });
      return res.status(409).json({
        success: false,
        message: 'This email is already registered and verified. Please sign in.',
      });
    }

    const profileName = otpDoc.pendingProfile?.name || 'Customer';
    const profilePhone = otpDoc.pendingProfile?.phone || '';
    const profilePasswordHash = otpDoc.pendingProfile.passwordHash;

    if (user) {
      user.name = profileName;
      user.phone = profilePhone;
      user.passwordHash = profilePasswordHash;
      user.isVerified = true;
      user.isActive = true;
      user.role = 'customer';
      await user.save();
    } else {
      user = await User.create({
        name: profileName,
        email,
        phone: profilePhone,
        passwordHash: profilePasswordHash,
        isVerified: true,
        isActive: true,
        role: 'customer',
      });
    }

    await OtpToken.deleteOne({ _id: otpDoc._id });

    return res.status(201).json({
      success: true,
      message: 'Registration successful. Please log in.',
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/login
 * Authenticates verified Customer accounts using email and password (no OTP sent on login).
 * Guides legacy verified customers without a passwordHash into OTP-verified password setup.
 */
export const customerLogin = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email || req.body?.identifier || req.body?.userId);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
        field: 'email',
      });
    }

    if (password.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your password.',
        field: 'password',
      });
    }

    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user || user.role !== 'customer' || !user.isVerified) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.passwordHash) {
      if (user.isActive === false) {
        return res.status(403).json({
          success: false,
          message: 'Your account is inactive. Please contact support.',
        });
      }
      return res.status(403).json({
        success: false,
        code: 'PASSWORD_SETUP_REQUIRED',
        requiresPasswordSetup: true,
        message:
          'No password is set for this account yet. Please verify your email via OTP to create a password.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact support.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/forgot-password/request-otp
 * Sends a 6-digit OTP to an existing verified customer email for password setup or reset.
 */
export const requestForgotPasswordOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
        field: 'email',
      });
    }

    const user = await User.findOne({ email });
    if (!user || user.role !== 'customer' || !user.isVerified) {
      return res.status(404).json({
        success: false,
        message: 'No verified customer account found with this email address.',
        field: 'email',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact support.',
        field: 'email',
      });
    }

    const { expiryMinutes, cooldownSeconds } = getOtpConfig();
    const existingOtp = await OtpToken.findOne({ email, purpose: 'reset_password' });
    if (existingOtp) {
      const waitSeconds = getCooldownRemaining(existingOtp.lastSentAt, cooldownSeconds);
      if (waitSeconds > 0) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${waitSeconds}s before requesting another reset code.`,
          retryAfterSeconds: waitSeconds,
        });
      }
    }

    const otp = generateNumericOtp();
    const otpHash = await hashOtp(otp);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

    await OtpToken.findOneAndUpdate(
      { email, purpose: 'reset_password' },
      {
        email,
        purpose: 'reset_password',
        otpHash,
        pendingProfile: undefined,
        verifiedForReset: false,
        resetTokenHash: null,
        attempts: 0,
        resendCount: 0,
        lastSentAt: now,
        expiresAt,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await sendOtpEmail({ to: email, name: user.name, otp, purpose: 'reset_password' });

    return res.status(200).json({
      success: true,
      message: `A 6-digit password reset code has been sent to ${email}.`,
      expiresInSeconds: expiryMinutes * 60,
      cooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/forgot-password/verify-otp
 * Verifies the reset OTP, consumes it immediately, and issues a short-lived single-use reset token.
 */
export const verifyForgotPasswordOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || '').trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Valid email address is required.',
        field: 'email',
      });
    }

    if (!isValidOtpFormat(otp)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter all 6 digits of the verification code.',
        field: 'otp',
      });
    }

    const user = await User.findOne({ email });
    if (!user || user.role !== 'customer' || !user.isVerified) {
      return res.status(404).json({
        success: false,
        message: 'No verified customer account found with this email address.',
        field: 'email',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact support.',
        field: 'email',
      });
    }

    const verification = await verifyStoredOtp({
      email,
      purpose: 'reset_password',
      otp,
      missingMessage: 'No active password reset code found. Please request a new OTP.',
      expiredMessage: 'Verification code has expired. Please request a new OTP.',
    });

    if (verification.status) {
      return res.status(verification.status).json({
        success: false,
        message: verification.message,
        field: verification.field,
      });
    }

    const { otpDoc } = verification;
    const resetToken = crypto.randomBytes(32).toString('hex');
    otpDoc.verifiedForReset = true;
    otpDoc.otpHash = 'VERIFIED_CONSUMED';
    otpDoc.resetTokenHash = hashResetToken(resetToken);
    otpDoc.expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await otpDoc.save();

    return res.status(200).json({
      success: true,
      message: 'Email verified. You can now set your new password.',
      resetToken,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/forgot-password/reset
 * Validates the verified resetToken, updates passwordHash using bcrypt, and deletes the reset token record.
 */
export const resetCustomerPassword = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const resetToken = String(req.body?.resetToken || '').trim();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Valid email address is required.',
        field: 'email',
      });
    }

    if (!resetToken) {
      return res.status(400).json({
        success: false,
        message: 'Password reset verification is required. Please verify your email OTP first.',
      });
    }

    if (!isValidPassword(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
        field: 'newPassword',
      });
    }

    if (confirmPassword !== newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.',
        field: 'confirmPassword',
      });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || user.role !== 'customer' || !user.isVerified) {
      return res.status(404).json({
        success: false,
        message: 'No verified customer account found with this email address.',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact support.',
      });
    }

    const otpDoc = await OtpToken.findOne({ email, purpose: 'reset_password' });
    if (
      !otpDoc ||
      !otpDoc.verifiedForReset ||
      !otpDoc.resetTokenHash ||
      otpDoc.expiresAt.getTime() < Date.now()
    ) {
      if (otpDoc && otpDoc.expiresAt.getTime() < Date.now()) {
        await OtpToken.deleteOne({ _id: otpDoc._id });
      }
      return res.status(400).json({
        success: false,
        message: 'Password reset session has expired or is invalid. Please request a new OTP.',
      });
    }

    if (!verifyResetTokenMatch(resetToken, otpDoc.resetTokenHash)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid password reset token. Please request a new verification code.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    await OtpToken.deleteOne({ _id: otpDoc._id });

    return res.status(200).json({
      success: true,
      message: 'Your password has been updated successfully. You can now sign in.',
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/staff/login
 * Authenticates active Staff and Business Admin accounts using email and password.
 */
export const staffLogin = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || password.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid email address and password are required.',
      });
    }

    const user = await User.findOne({ email }).select('+passwordHash');

    // Return generic credentials error so non-existent emails or customer accounts are not leaked.
    if (!user || !['staff', 'admin', 'business_admin'].includes(user.role) || !user.passwordHash) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact your business administrator.',
      });
    }

    if (user.role !== 'admin' && !user.businessId) {
      return res.status(403).json({
        success: false,
        message: 'Account is not linked to a business. Please contact your administrator.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/resend-otp
 * Regenerates and resends a fresh 6-digit OTP for customer registration or password reset.
 */
export const resendOtp = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const purpose =
      req.body?.purpose === 'register'
        ? 'register'
        : req.body?.purpose === 'reset_password'
          ? 'reset_password'
          : null;

    if (!isValidEmail(email) || !purpose) {
      return res.status(400).json({
        success: false,
        message: 'Valid email and OTP purpose are required.',
      });
    }

    const { expiryMinutes, cooldownSeconds, maxResends } = getOtpConfig();
    const existingOtp = await OtpToken.findOne({ email, purpose });

    if (existingOtp) {
      const waitSeconds = getCooldownRemaining(existingOtp.lastSentAt, cooldownSeconds);
      if (waitSeconds > 0) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${waitSeconds}s before resending another code.`,
          retryAfterSeconds: waitSeconds,
        });
      }

      if (existingOtp.resendCount >= maxResends) {
        return res.status(429).json({
          success: false,
          message: 'Maximum resend attempts reached. Please restart verification later.',
        });
      }
    }

    let recipientName = '';
    if (purpose === 'register') {
      const existingUser = await User.findOne({ email });
      if (existingUser && (existingUser.isVerified || existingUser.role !== 'customer')) {
        return res.status(409).json({
          success: false,
          message: 'This email is already verified. Please sign in instead.',
        });
      }
      if (!existingOtp?.pendingProfile?.name || !existingOtp?.pendingProfile?.passwordHash) {
        return res.status(400).json({
          success: false,
          message: 'Registration session expired. Please submit your signup details again.',
        });
      }
      recipientName = existingOtp.pendingProfile.name;
    } else {
      const user = await User.findOne({ email });
      if (!user || user.role !== 'customer' || !user.isVerified) {
        return res.status(404).json({
          success: false,
          message: 'No verified customer account found with this email.',
        });
      }
      if (user.isActive === false) {
        return res.status(403).json({
          success: false,
          message: 'Your account is inactive. Please contact support.',
        });
      }
      recipientName = user.name;
    }

    const otp = generateNumericOtp();
    const otpHash = await hashOtp(otp);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);

    await OtpToken.findOneAndUpdate(
      { email, purpose },
      {
        email,
        purpose,
        otpHash,
        ...(purpose === 'register' && existingOtp?.pendingProfile
          ? { pendingProfile: existingOtp.pendingProfile }
          : { pendingProfile: undefined }),
        verifiedForReset: false,
        resetTokenHash: null,
        attempts: 0,
        resendCount: (existingOtp?.resendCount || 0) + 1,
        lastSentAt: now,
        expiresAt,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await sendOtpEmail({ to: email, name: recipientName, otp, purpose });

    return res.status(200).json({
      success: true,
      message: `A new 6-digit verification code has been sent to ${email}.`,
      expiresInSeconds: expiryMinutes * 60,
      cooldownSeconds,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/auth/me
 * Protected route returning the authenticated verified customer.
 */
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeJSON(),
  });
};

/**
 * POST /api/auth/logout
 * Stateless client logout acknowledgement endpoint.
 */
export const logoutUser = (_req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};
