import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/server.js';
import { verifyAuthToken } from '../src/utils/tokenUtils.js';
import { User } from '../src/models/User.js';
import { OtpToken } from '../src/models/OtpToken.js';
import { setMailerTransporterForTests } from '../src/config/mailer.js';

let server;
let baseUrl;
const sentEmails = [];

const extractOtpFromText = (text) => {
  const match = String(text || '').match(/\b(\d{6})\b/);
  return match ? match[1] : null;
};

before(async () => {
  const testDbUri =
    process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_auth_test';
  await mongoose.connect(testDbUri);

  // Capture outgoing Nodemailer payloads cleanly without network SMTP calls
  setMailerTransporterForTests({
    async sendMail(mailOptions) {
      const otp = extractOtpFromText(mailOptions.text);
      sentEmails.push({
        to: mailOptions.to,
        subject: mailOptions.subject,
        otp,
      });
      return { messageId: `test-${Date.now()}` };
    },
  });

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
  await OtpToken.deleteMany({});
  await mongoose.disconnect();
});

beforeEach(async () => {
  sentEmails.length = 0;
  await User.deleteMany({});
  await OtpToken.deleteMany({});
});

const api = async (path, { method = 'POST', body, token } = {}) => {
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

test('Registration flow: validates fields + passwords, hides plain OTP/password, handles wrong/expired/resend, activates verified user', async () => {
  const email = 'riya.patel@example.com';
  const password = 'CustomerPass@2026';

  // Invalid email rejected
  const badEmail = await api('/api/auth/register/request-otp', {
    body: {
      name: 'Riya Patel',
      email: 'not-an-email',
      phone: '+1 555 200 1000',
      password,
      confirmPassword: password,
    },
  });
  assert.equal(badEmail.status, 400);

  // Short password & mismatched confirmPassword rejected
  const shortPass = await api('/api/auth/register/request-otp', {
    body: {
      name: 'Riya Patel',
      email,
      phone: '+1 555 200 1000',
      password: '123',
      confirmPassword: '123',
    },
  });
  assert.equal(shortPass.status, 400);

  const mismatchPass = await api('/api/auth/register/request-otp', {
    body: {
      name: 'Riya Patel',
      email,
      phone: '+1 555 200 1000',
      password,
      confirmPassword: 'DifferentPass@2026',
    },
  });
  assert.equal(mismatchPass.status, 400);

  // Request registration OTP
  const reqRes = await api('/api/auth/register/request-otp', {
    body: {
      name: 'Riya Patel',
      email,
      phone: '+1 (555) 200-1000',
      password,
      confirmPassword: password,
    },
  });
  assert.equal(reqRes.status, 200);
  assert.equal(reqRes.data.success, true);
  assert.equal(reqRes.data.otp, undefined, 'OTP must never be exposed in API response');

  // Verify email sent & no active user exists yet
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, email);
  const firstOtp = sentEmails[0].otp;
  assert.match(firstOtp, /^\d{6}$/);

  const unverifiedUserCount = await User.countDocuments({ email });
  assert.equal(unverifiedUserCount, 0, 'User must not exist before OTP verification');

  // Ensure stored OTP & pending password in MongoDB are hashed (never plain text)
  const storedToken = await OtpToken.findOne({ email, purpose: 'register' });
  assert.ok(storedToken);
  assert.notEqual(storedToken.otpHash, firstOtp);
  assert.ok(storedToken.pendingProfile?.passwordHash);
  assert.notEqual(storedToken.pendingProfile.passwordHash, password);
  assert.equal(await bcrypt.compare(password, storedToken.pendingProfile.passwordHash), true);

  // Wrong OTP increments attempts and fails
  const wrongOtp = firstOtp === '999999' ? '888888' : '999999';
  const wrongRes = await api('/api/auth/register/verify-otp', {
    body: { email, otp: wrongOtp },
  });
  assert.equal(wrongRes.status, 400);

  // Immediate resend hits cooldown (429)
  const cooldownRes = await api('/api/auth/resend-otp', {
    body: { email, purpose: 'register' },
  });
  assert.equal(cooldownRes.status, 429);

  // Simulate cooldown passed & resend fresh OTP
  await OtpToken.updateOne(
    { email, purpose: 'register' },
    { $set: { lastSentAt: new Date(Date.now() - 65 * 1000) } }
  );
  const resendRes = await api('/api/auth/resend-otp', {
    body: { email, purpose: 'register' },
  });
  assert.equal(resendRes.status, 200);
  assert.equal(sentEmails.length, 2);
  const secondOtp = sentEmails[1].otp;
  assert.match(secondOtp, /^\d{6}$/);

  // Verify with valid resent OTP -> activates verified user WITHOUT generating JWT or session
  const verifyRes = await api('/api/auth/register/verify-otp', {
    body: { email, otp: secondOtp },
  });
  assert.equal(verifyRes.status, 201);
  assert.equal(verifyRes.data.success, true);
  assert.equal(verifyRes.data.message, 'Registration successful. Please log in.');
  assert.equal(verifyRes.data.token, undefined, 'Registration must NOT auto-login or issue a JWT');
  assert.equal(verifyRes.data.user.email, email);
  assert.equal(verifyRes.data.user.isVerified, true);
  assert.equal(verifyRes.data.user.role, 'customer');
  assert.equal(verifyRes.data.user.lastLoginAt, null, 'User has not logged in yet');
  assert.equal('passwordHash' in verifyRes.data.user, false);
  assert.equal(JSON.stringify(verifyRes.data).includes('passwordHash'), false);

  // Protected customer API remains inaccessible until customer logs in manually
  const unauthedMe = await api('/api/auth/me', { method: 'GET' });
  assert.equal(unauthedMe.status, 401);

  // Newly created user logs in manually with email + password (no OTP sent) -> receives JWT
  const postRegLogin = await api('/api/auth/login', {
    body: { email, password },
  });
  assert.equal(postRegLogin.status, 200);
  assert.ok(postRegLogin.data.token);
  assert.equal(postRegLogin.data.user.email, email);
  assert.equal(sentEmails.length, 2, 'No OTP email must be sent during normal password login');

  // Protected route succeeds only after manual password login
  const authedMe = await api('/api/auth/me', { method: 'GET', token: postRegLogin.data.token });
  assert.equal(authedMe.status, 200);
  assert.equal(authedMe.data.user.email, email);

  // Duplicate email registration rejected cleanly (409)
  const dupRes = await api('/api/auth/register/request-otp', {
    body: {
      name: 'Another User',
      email,
      phone: '+1 (555) 999-0000',
      password,
      confirmPassword: password,
    },
  });
  assert.equal(dupRes.status, 409);
});

test('Expired OTP & max attempts enforcement', async () => {
  const email = 'expired.case@example.com';
  const password = 'ExpiredPass@2026';

  await api('/api/auth/register/request-otp', {
    body: {
      name: 'Expired Case',
      email,
      phone: '+1 555 444 3333',
      password,
      confirmPassword: password,
    },
  });
  const otp = sentEmails[0].otp;

  // Force expiration into past
  await OtpToken.updateOne(
    { email, purpose: 'register' },
    { $set: { expiresAt: new Date(Date.now() - 5000) } }
  );
  const expiredRes = await api('/api/auth/register/verify-otp', {
    body: { email, otp },
  });
  assert.equal(expiredRes.status, 400);
  assert.match(expiredRes.data.message, /expired/i);

  // Re-request after cooldown and exceed attempt limit
  await api('/api/auth/register/request-otp', {
    body: {
      name: 'Expired Case',
      email,
      phone: '+1 555 444 3333',
      password,
      confirmPassword: password,
    },
  });
  const bad = sentEmails[1].otp === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) {
    const attemptRes = await api('/api/auth/register/verify-otp', {
      body: { email, otp: bad },
    });
    assert.equal(attemptRes.status, 400);
  }
  const lockedRes = await api('/api/auth/register/verify-otp', {
    body: { email, otp: sentEmails[1].otp },
  });
  assert.equal(lockedRes.status, 429);
});

test('Customer Email + Password Login (/api/auth/login) & Protected Route (/api/auth/me) access', async () => {
  const email = 'alex.login@example.com';
  const password = 'AlexStrongPass@2026';
  const passwordHash = await bcrypt.hash(password, 10);

  // Legacy OTP-only login routes removed
  const oldReqOtp = await api('/api/auth/login/request-otp', { body: { email } });
  assert.equal(oldReqOtp.status, 404);
  const oldVerifyOtp = await api('/api/auth/login/verify-otp', { body: { email, otp: '123456' } });
  assert.equal(oldVerifyOtp.status, 404);

  // Invalid email format rejected
  const badEmailRes = await api('/api/auth/login', {
    body: { email: 'not-valid', password },
  });
  assert.equal(badEmailRes.status, 400);

  // Unregistered email fails with generic 401
  const unregRes = await api('/api/auth/login', {
    body: { email: 'missing@example.com', password },
  });
  assert.equal(unregRes.status, 401);
  assert.equal(unregRes.data.message, 'Invalid email or password.');

  // Create verified customer with passwordHash
  await User.create({
    name: 'Alex Login',
    email,
    phone: '+1 (555) 234-8900',
    passwordHash,
    isVerified: true,
    isActive: true,
    role: 'customer',
  });

  // Wrong password -> generic 401, identical message
  const wrongPassRes = await api('/api/auth/login', {
    body: { email, password: 'WrongPassword!' },
  });
  assert.equal(wrongPassRes.status, 401);
  assert.equal(wrongPassRes.data.message, unregRes.data.message);

  // Inactive customer rejected (403)
  await User.create({
    name: 'Inactive Customer',
    email: 'inactive.cust@example.com',
    phone: '+1 555 234 0000',
    passwordHash,
    isVerified: true,
    isActive: false,
    role: 'customer',
  });
  const inactiveCustRes = await api('/api/auth/login', {
    body: { email: 'inactive.cust@example.com', password },
  });
  assert.equal(inactiveCustRes.status, 403);
  assert.match(inactiveCustRes.data.message, /inactive/i);

  // Staff user cannot sign in through customer login endpoint
  await User.create({
    name: 'Staff In Customer Portal',
    email: 'staff.test@example.com',
    passwordHash,
    isVerified: true,
    isActive: true,
    role: 'staff',
    businessId: new mongoose.Types.ObjectId(),
  });
  const staffOnCustomerRes = await api('/api/auth/login', {
    body: { email: 'staff.test@example.com', password },
  });
  assert.equal(staffOnCustomerRes.status, 401);

  // Valid customer login succeeds with JWT & safe user without sending any OTP
  const loginRes = await api('/api/auth/login', {
    body: { email: '  ALEX.LOGIN@example.com ', password },
  });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.data.token);
  assert.equal(loginRes.data.user.email, email);
  assert.equal('passwordHash' in loginRes.data.user, false);
  assert.equal(sentEmails.length, 0);

  // Protected route rejects unauthenticated access
  const noAuth = await api('/api/auth/me', { method: 'GET' });
  assert.equal(noAuth.status, 401);

  // Protected route rejects tampered token
  const badAuth = await api('/api/auth/me', { method: 'GET', token: 'invalid.jwt.token' });
  assert.equal(badAuth.status, 401);

  // Protected route succeeds with real JWT
  const okAuth = await api('/api/auth/me', { method: 'GET', token: loginRes.data.token });
  assert.equal(okAuth.status, 200);
  assert.equal(okAuth.data.user.email, email);
});

test('Forgot Password OTP flow & Legacy Customer without passwordHash setup flow', async () => {
  const email = 'legacy.customer@example.com';

  // Legacy verified customer without passwordHash (matches existing MongoDB customers)
  const legacyUser = await User.create({
    name: 'Harsha Legacy',
    email,
    phone: '+91 98765 43210',
    isVerified: true,
    isActive: true,
    role: 'customer',
    passwordHash: null,
  });

  // Attempting password login prompts OTP password setup without exposing passwordHash or setting default password
  const legacyAttempt = await api('/api/auth/login', {
    body: { email, password: 'AnyPassword123' },
  });
  assert.equal(legacyAttempt.status, 403);
  assert.equal(legacyAttempt.data.requiresPasswordSetup, true);
  assert.equal(legacyAttempt.data.token, undefined);

  // Staff cannot reset password via customer forgot-password flow
  await User.create({
    name: 'Protected Staff',
    email: 'staff.locked@example.com',
    isVerified: true,
    isActive: true,
    role: 'staff',
    businessId: new mongoose.Types.ObjectId(),
    passwordHash: await bcrypt.hash('StaffPass@123', 10),
  });
  const staffResetAttempt = await api('/api/auth/forgot-password/request-otp', {
    body: { email: 'staff.locked@example.com' },
  });
  assert.equal(staffResetAttempt.status, 404);

  // Request forgot-password OTP for legacy customer
  const reqReset = await api('/api/auth/forgot-password/request-otp', {
    body: { email },
  });
  assert.equal(reqReset.status, 200);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, email);
  const resetOtp = sentEmails[0].otp;

  // Resend cooldown enforced
  const cooldownReset = await api('/api/auth/resend-otp', {
    body: { email, purpose: 'reset_password' },
  });
  assert.equal(cooldownReset.status, 429);

  // Wrong OTP rejected
  const badOtp = resetOtp === '123456' ? '654321' : '123456';
  const badVerify = await api('/api/auth/forgot-password/verify-otp', {
    body: { email, otp: badOtp },
  });
  assert.equal(badVerify.status, 400);

  // Correct OTP issues resetToken and consumes OTP immediately
  const okVerify = await api('/api/auth/forgot-password/verify-otp', {
    body: { email, otp: resetOtp },
  });
  assert.equal(okVerify.status, 200);
  assert.ok(okVerify.data.resetToken);

  // Reusing the same OTP must be rejected
  const replayOtp = await api('/api/auth/forgot-password/verify-otp', {
    body: { email, otp: resetOtp },
  });
  assert.equal(replayOtp.status, 400);

  // Mismatched confirmPassword rejected
  const newPassword = 'NewCustomerPass@2026';
  const mismatchReset = await api('/api/auth/forgot-password/reset', {
    body: {
      email,
      resetToken: okVerify.data.resetToken,
      newPassword,
      confirmPassword: 'OtherPassword@2026',
    },
  });
  assert.equal(mismatchReset.status, 400);

  // Valid reset updates passwordHash, preserves user ID & data, and deletes OtpToken
  const finalReset = await api('/api/auth/forgot-password/reset', {
    body: {
      email,
      resetToken: okVerify.data.resetToken,
      newPassword,
      confirmPassword: newPassword,
    },
  });
  assert.equal(finalReset.status, 200);

  const remainingOtpDocs = await OtpToken.countDocuments({ email, purpose: 'reset_password' });
  assert.equal(remainingOtpDocs, 0, 'Reset OTP record must be invalidated/deleted after reset');

  // Reusing resetToken must fail
  const replayReset = await api('/api/auth/forgot-password/reset', {
    body: {
      email,
      resetToken: okVerify.data.resetToken,
      newPassword: 'AnotherPass@2026',
      confirmPassword: 'AnotherPass@2026',
    },
  });
  assert.equal(replayReset.status, 400);

  // Existing user _id and profile fields preserved, password login works immediately
  const updatedUser = await User.findById(legacyUser._id).select('+passwordHash');
  assert.equal(updatedUser._id.toString(), legacyUser._id.toString());
  assert.equal(updatedUser.name, 'Harsha Legacy');
  assert.equal(updatedUser.phone, '+91 98765 43210');
  assert.equal(await bcrypt.compare(newPassword, updatedUser.passwordHash), true);

  const loginAfterReset = await api('/api/auth/login', {
    body: { email, password: newPassword },
  });
  assert.equal(loginAfterReset.status, 200);
  assert.ok(loginAfterReset.data.token);
  assert.equal(loginAfterReset.data.user.id, legacyUser._id.toString());
});

test('Rejects cleanly when Gmail SMTP credentials are missing (no Ethereal fallback)', async () => {
  const { getMailerTransporter } = await import('../src/config/mailer.js');
  const prevUser = process.env.SMTP_USER;
  const prevPass = process.env.SMTP_PASS;
  const prevHost = process.env.SMTP_HOST;

  try {
    setMailerTransporterForTests(null);
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_USER = '';
    process.env.SMTP_PASS = '';

    await assert.rejects(() => getMailerTransporter(), /Gmail SMTP is not configured/i);
  } finally {
    process.env.SMTP_HOST = prevHost;
    process.env.SMTP_USER = prevUser;
    process.env.SMTP_PASS = prevPass;
  }
});

test('Staff & Business Admin Email + Password Login (/api/auth/staff/login)', async () => {
  const bizId = new mongoose.Types.ObjectId();
  const svcId1 = new mongoose.Types.ObjectId();
  const svcId2 = new mongoose.Types.ObjectId();
  const passwordHash = await bcrypt.hash('StaffPass@2026', 10);

  // 1. Valid staff login (mixed-case email tests normalization + multiple assignedServiceIds)
  const staffUser = await User.create({
    name: 'Elena Staff',
    email: 'staff@apexhealth.com',
    phone: '+91 98765 00001',
    isVerified: true,
    role: 'staff',
    businessId: bizId,
    assignedServiceIds: [svcId1, svcId2],
    passwordHash,
    isActive: true,
  });

  const staffRes = await api('/api/auth/staff/login', {
    body: { email: '  STAFF@ApexHealth.com ', password: 'StaffPass@2026' },
  });
  assert.equal(staffRes.status, 200);
  assert.equal(staffRes.data.success, true);
  assert.ok(staffRes.data.token);
  assert.equal(staffRes.data.user.role, 'staff');
  assert.equal(staffRes.data.user.businessId, bizId.toString());
  assert.deepEqual(staffRes.data.user.assignedServiceIds, [svcId1.toString(), svcId2.toString()]);
  assert.equal(staffRes.data.user.isActive, true);
  assert.equal('passwordHash' in staffRes.data.user, false);
  assert.equal(JSON.stringify(staffRes.data).includes('passwordHash'), false);

  // JWT payload format preserved: { sub, email, role }
  const decodedStaff = verifyAuthToken(staffRes.data.token);
  assert.equal(decodedStaff.sub, staffUser._id.toString());
  assert.equal(decodedStaff.email, 'staff@apexhealth.com');
  assert.equal(decodedStaff.role, 'staff');

  // lastLoginAt updated in DB
  const refreshedStaff = await User.findById(staffUser._id);
  assert.ok(refreshedStaff.lastLoginAt instanceof Date);

  // Protected /api/auth/me works & hides passwordHash
  const meRes = await api('/api/auth/me', { method: 'GET', token: staffRes.data.token });
  assert.equal(meRes.status, 200);
  assert.equal('passwordHash' in meRes.data.user, false);

  // 2. Valid business_admin login
  const adminUser = await User.create({
    name: 'Dr. Evelyn Admin',
    email: 'admin@apexhealth.com',
    isVerified: true,
    role: 'business_admin',
    businessId: bizId,
    passwordHash,
    isActive: true,
  });
  const adminRes = await api('/api/auth/staff/login', {
    body: { email: 'admin@apexhealth.com', password: 'StaffPass@2026' },
  });
  assert.equal(adminRes.status, 200);
  assert.ok(adminRes.data.token);
  assert.equal(adminRes.data.user.role, 'business_admin');
  assert.equal(adminRes.data.user.businessId, bizId.toString());
  assert.equal('passwordHash' in adminRes.data.user, false);
  const decodedAdmin = verifyAuthToken(adminRes.data.token);
  assert.equal(decodedAdmin.sub, adminUser._id.toString());
  assert.equal(decodedAdmin.role, 'business_admin');

  // 3. Invalid password -> generic 401
  const badPassRes = await api('/api/auth/staff/login', {
    body: { email: 'staff@apexhealth.com', password: 'WrongPassword123' },
  });
  assert.equal(badPassRes.status, 401);
  assert.equal(badPassRes.data.message, 'Invalid email or password.');
  assert.equal(badPassRes.data.token, undefined);

  // Unknown email -> identical generic 401 (no email enumeration)
  const unknownRes = await api('/api/auth/staff/login', {
    body: { email: 'nobody@apexhealth.com', password: 'StaffPass@2026' },
  });
  assert.equal(unknownRes.status, 401);
  assert.equal(unknownRes.data.message, badPassRes.data.message);

  // 4. Customer attempting staff login -> generic 401 (no token, no enumeration)
  await User.create({
    name: 'Customer Account',
    email: 'cust@example.com',
    isVerified: true,
    role: 'customer',
    passwordHash,
    isActive: true,
  });
  const custRes = await api('/api/auth/staff/login', {
    body: { email: 'cust@example.com', password: 'StaffPass@2026' },
  });
  assert.equal(custRes.status, 401);
  assert.equal(custRes.data.message, 'Invalid email or password.');
  assert.equal(custRes.data.token, undefined);

  // 5. Inactive staff account -> rejected cleanly (403)
  await User.create({
    name: 'Inactive Staff',
    email: 'inactive.staff@apexhealth.com',
    isVerified: true,
    role: 'staff',
    businessId: bizId,
    passwordHash,
    isActive: false,
  });
  const inactiveRes = await api('/api/auth/staff/login', {
    body: { email: 'inactive.staff@apexhealth.com', password: 'StaffPass@2026' },
  });
  assert.equal(inactiveRes.status, 403);
  assert.equal(inactiveRes.data.token, undefined);

  // 6. Staff without businessId -> rejected cleanly (403)
  await User.create({
    name: 'Unassigned Staff',
    email: 'nobiz.staff@apexhealth.com',
    isVerified: true,
    role: 'staff',
    businessId: null,
    passwordHash,
    isActive: true,
  });
  const noBizRes = await api('/api/auth/staff/login', {
    body: { email: 'nobiz.staff@apexhealth.com', password: 'StaffPass@2026' },
  });
  assert.equal(noBizRes.status, 403);
  assert.equal(noBizRes.data.token, undefined);
});
