const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

export const isValidEmail = (email) => EMAIL_REGEX.test(normalizeEmail(email));

export const isValidName = (name) => {
  const trimmed = String(name || '').trim();
  return trimmed.length >= 2 && trimmed.length <= 100;
};

export const isValidPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
};

export const isValidOtpFormat = (otp) => /^\d{6}$/.test(String(otp || '').trim());

export const isValidPassword = (password) =>
  typeof password === 'string' && password.trim().length >= 6 && password.length <= 128;
