import nodemailer from 'nodemailer';

let cachedTransporter = null;
let cachedKey = '';

const createErrorWithStatus = (message, statusCode = 500) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

/**
 * Create or reuse a Nodemailer Gmail SMTP transporter from backend/.env.
 * Throws a clear configuration error if SMTP_HOST, SMTP_USER, or SMTP_PASS is missing.
 */
export const getMailerTransporter = async () => {
  const host = String(process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').trim();

  if (!host || !user || !pass) {
    throw createErrorWithStatus(
      'Gmail SMTP is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS (Gmail App Password) in backend/.env.',
      500
    );
  }

  const key = `${host}:${port}:${secure}:${user}`;
  if (cachedTransporter && cachedKey === key) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
  cachedKey = key;
  return cachedTransporter;
};

/**
 * Allow injecting a mock/custom transporter in automated tests.
 */
export const setMailerTransporterForTests = (transporter) => {
  cachedTransporter = transporter;
  cachedKey = 'test-override';
};

/**
 * Send a 6-digit OTP verification email directly via Gmail SMTP.
 */
export const sendOtpEmail = async ({ to, name, otp, purpose }) => {
  const transporter =
    cachedKey === 'test-override' && cachedTransporter
      ? cachedTransporter
      : await getMailerTransporter();

  const isRegister = purpose === 'register';
  const isResetPassword = purpose === 'reset_password';
  const expiryMinutes = Number(process.env.OTP_EXPIRY_MINUTES || 5);
  const subject = isRegister
    ? 'Verify Your QueueLess Account – 6-Digit OTP'
    : isResetPassword
      ? 'Reset Your QueueLess Password – 6-Digit OTP'
      : 'QueueLess Verification – 6-Digit OTP';

  const greetingName = name ? `Hi ${name},` : 'Hello,';
  const purposeText = isRegister
    ? 'Use the 6-digit verification code below to verify your email and activate your QueueLess customer account.'
    : isResetPassword
      ? 'Use the 6-digit verification code below to verify your email ownership and create a new QueueLess password.'
      : 'Use the 6-digit verification code below to complete your QueueLess verification.';

  const senderAddress = String(
    process.env.EMAIL_FROM || process.env.SMTP_USER || ''
  ).trim();

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; background:#F7F9FC; padding:32px 16px; color:#14213D;">
      <div style="max-width:480px; margin:0 auto; background:#FFFFFF; border-radius:16px; border:1px solid #E2E8F0; padding:32px;">
        <div style="margin-bottom:20px;">
          <span style="font-size:22px; font-weight:800; color:#14213D;">Queue<span style="color:#2563EB;">Less</span></span>
        </div>
        <p style="font-size:15px; font-weight:600; margin:0 0 8px;">${greetingName}</p>
        <p style="font-size:14px; color:#475569; line-height:1.6; margin:0 0 24px;">${purposeText}</p>
        <div style="background:#EAF2FF; border:1px solid #BFDBFE; border-radius:12px; padding:18px; text-align:center; margin-bottom:24px;">
          <div style="font-size:11px; text-transform:uppercase; letter-spacing:1.2px; color:#2563EB; font-weight:700; margin-bottom:6px;">
            Your QueueLess Verification Code
          </div>
          <div style="font-family: monospace; font-size:32px; font-weight:800; letter-spacing:8px; color:#14213D;">
            ${otp}
          </div>
        </div>
        <p style="font-size:12px; color:#64748B; line-height:1.5; margin:0;">
          This code expires in <strong>${expiryMinutes} minutes</strong>. Never share this OTP with anyone. If you did not request this email, you can safely ignore it.
        </p>
      </div>
    </div>
  `;

  try {
    return await transporter.sendMail({
      from: senderAddress,
      to,
      subject,
      text: `${greetingName}\n\n${purposeText}\n\nYour QueueLess verification code is: ${otp}\n\nThis code expires in ${expiryMinutes} minutes.`,
      html,
    });
  } catch (err) {
    console.error(`[Mailer] Email delivery failed (code: ${err?.code || err?.responseCode || 'SMTP_ERROR'}).`);
    throw createErrorWithStatus(
      'Failed to send verification email via Gmail SMTP. Please verify your SMTP credentials and try again.',
      502
    );
  }
};
