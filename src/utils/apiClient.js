const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export const AUTH_TOKEN_STORAGE_KEY = 'queueless_auth_token';

const parseResponse = async (res) => {
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const err = new Error(payload?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = payload?.code;
    err.field = payload?.field;
    err.requiresPasswordSetup = Boolean(payload?.requiresPasswordSetup);
    err.refundRequired = Boolean(payload?.refundRequired);
    err.retryAfterSeconds = payload?.retryAfterSeconds;
    err.existingBookingId = payload?.existingBookingId;
    err.existingTokenCode = payload?.existingTokenCode;
    throw err;
  }
  return payload;
};

const apiRequest = async (endpoint, { method = 'GET', body, token } = {}) => {
  const authToken = token || localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return parseResponse(res);
};

// ===== Auth & OTP APIs =====
export const requestRegisterOtpApi = ({ name, email, phone, password, confirmPassword }) =>
  apiRequest('/auth/register/request-otp', {
    method: 'POST',
    body: { name, email, phone, password, confirmPassword },
  });

export const verifyRegisterOtpApi = ({ email, otp }) =>
  apiRequest('/auth/register/verify-otp', {
    method: 'POST',
    body: { email, otp },
  });

export const customerLoginApi = ({ email, password }) =>
  apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  });

export const requestForgotPasswordOtpApi = ({ email }) =>
  apiRequest('/auth/forgot-password/request-otp', {
    method: 'POST',
    body: { email },
  });

export const verifyForgotPasswordOtpApi = ({ email, otp }) =>
  apiRequest('/auth/forgot-password/verify-otp', {
    method: 'POST',
    body: { email, otp },
  });

export const resetCustomerPasswordApi = ({ email, resetToken, newPassword, confirmPassword }) =>
  apiRequest('/auth/forgot-password/reset', {
    method: 'POST',
    body: { email, resetToken, newPassword, confirmPassword },
  });

export const resendOtpApi = ({ email, purpose }) =>
  apiRequest('/auth/resend-otp', {
    method: 'POST',
    body: { email, purpose },
  });

export const fetchMeApi = (token) =>
  apiRequest('/auth/me', {
    method: 'GET',
    token,
  });

export const logoutApi = () =>
  apiRequest('/auth/logout', {
    method: 'POST',
  });

// ===== Public Business Registration API =====
export const registerBusinessApi = (payload) =>
  apiRequest('/businesses/register', {
    method: 'POST',
    body: payload,
  });

// ===== Staff & Business Admin Authentication APIs =====
export const staffLoginApi = ({ email, password }) =>
  apiRequest('/auth/staff/login', {
    method: 'POST',
    body: { email, password },
  });

// ===== Admin Staff Management APIs =====
export const fetchAdminStaffApi = (businessId = '') => {
  const qs = businessId && businessId !== 'all' ? `?businessId=${encodeURIComponent(businessId)}` : '';
  return apiRequest(`/admin/staff${qs}`, { method: 'GET' });
};

export const createAdminStaffApi = (payload) =>
  apiRequest('/admin/staff', {
    method: 'POST',
    body: payload,
  });

export const updateAdminStaffApi = (staffId, payload) =>
  apiRequest(`/admin/staff/${encodeURIComponent(staffId)}`, {
    method: 'PUT',
    body: payload,
  });

export const updateAdminStaffStatusApi = (staffId, isActive) =>
  apiRequest(`/admin/staff/${encodeURIComponent(staffId)}/status`, {
    method: 'PATCH',
    body: { isActive },
  });

// ===== Staff Queue Management APIs =====
export const fetchStaffServicesApi = () =>
  apiRequest('/staff/services', { method: 'GET' });

export const fetchStaffQueueApi = (serviceId, dateKey) => {
  const qs = new URLSearchParams();
  if (serviceId) qs.set('serviceId', serviceId);
  if (dateKey) qs.set('dateKey', dateKey);
  return apiRequest(`/staff/queue?${qs.toString()}`, { method: 'GET' });
};

export const staffCallNextApi = ({ serviceId, bookingType, dateKey }) =>
  apiRequest('/staff/queue/call-next', {
    method: 'POST',
    body: {
      serviceId,
      ...(bookingType ? { bookingType } : {}),
      ...(dateKey ? { dateKey } : {}),
    },
  });

export const staffCompleteTokenApi = (bookingId, { serviceId }) =>
  apiRequest(`/staff/queue/${encodeURIComponent(bookingId)}/complete`, {
    method: 'POST',
    body: { serviceId },
  });

export const staffNoShowTokenApi = (bookingId, { serviceId, reason } = {}) =>
  apiRequest(`/staff/queue/${encodeURIComponent(bookingId)}/no-show`, {
    method: 'POST',
    body: { serviceId, ...(reason ? { reason } : {}) },
  });

export const staffRecallTokenApi = (bookingId, { serviceId }) =>
  apiRequest(`/staff/queue/${encodeURIComponent(bookingId)}/recall`, {
    method: 'POST',
    body: { serviceId },
  });

// ===== Dynamic Business & Service APIs =====
export const fetchCategoriesApi = () =>
  apiRequest('/businesses/categories', { method: 'GET' });

export const fetchBusinessesApi = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.city && params.city !== 'all') qs.set('city', params.city);
  if (params.search) qs.set('search', params.search);
  if (params.sort) qs.set('sort', params.sort);
  const query = qs.toString();
  return apiRequest(`/businesses${query ? `?${query}` : ''}`, { method: 'GET' });
};

export const fetchBusinessByIdApi = (id) =>
  apiRequest(`/businesses/${encodeURIComponent(id)}`, { method: 'GET' });

export const fetchServiceSlotsApi = (businessId, serviceId, dateKey) =>
  apiRequest(
    `/businesses/${encodeURIComponent(businessId)}/services/${encodeURIComponent(serviceId)}/slots?date=${encodeURIComponent(dateKey)}`,
    { method: 'GET' }
  );

// ===== Customer Booking & Queue APIs =====
export const createBookingApi = (payload) =>
  apiRequest('/bookings', {
    method: 'POST',
    body: payload,
  });

export const fetchMyBookingsApi = () =>
  apiRequest('/bookings/my', { method: 'GET' });

export const fetchBookingByIdApi = (id) =>
  apiRequest(`/bookings/${encodeURIComponent(id)}`, { method: 'GET' });

export const cancelBookingApi = (id, reason = '') =>
  apiRequest(`/bookings/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: reason ? { reason } : {},
  });

export const postponeBookingApi = (id, minutes = 10) =>
  apiRequest(`/bookings/${encodeURIComponent(id)}/postpone`, {
    method: 'POST',
    body: { minutes },
  });

// ===== Public Queue Tracking & Ticker APIs =====
export const trackTokenPublicApi = (tokenCode) =>
  apiRequest(`/queue/track/${encodeURIComponent(tokenCode)}`, { method: 'GET' });

export const fetchLiveTickerApi = () =>
  apiRequest('/queue/ticker', { method: 'GET' });

// ===== QR Code Check-in APIs =====
export const fetchBookingQrApi = (id) =>
  apiRequest(`/bookings/${encodeURIComponent(id)}/qr`, { method: 'GET' });

export const validateQrCheckInApi = ({ qrToken, bookingId }) =>
  apiRequest('/qr/validate', {
    method: 'POST',
    body: { qrToken, ...(bookingId ? { bookingId } : {}) },
  });

// ===== Customer Profile & Notifications APIs =====
export const fetchCustomerProfileApi = () =>
  apiRequest('/customer/profile', { method: 'GET' });

export const updateCustomerProfileApi = (payload) =>
  apiRequest('/customer/profile', {
    method: 'PUT',
    body: payload,
  });

export const fetchNotificationsApi = () =>
  apiRequest('/notifications', { method: 'GET' });

export const markNotificationReadApi = (id) =>
  apiRequest(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  });

export const markAllNotificationsReadApi = () =>
  apiRequest('/notifications/read-all', {
    method: 'PATCH',
  });

// ===== Razorpay Payment APIs =====
export const createPaymentOrderApi = (payload) =>
  apiRequest('/payments/create-order', {
    method: 'POST',
    body: payload,
  });

export const verifyPaymentAndBookApi = (payload) =>
  apiRequest('/payments/verify-and-book', {
    method: 'POST',
    body: payload,
  });

export const confirmDemoPaymentApi = (payload) =>
  apiRequest('/payments/demo/confirm', {
    method: 'POST',
    body: payload,
  });

export const markPaymentFailedApi = (orderId, payload = {}) =>
  apiRequest(`/payments/${encodeURIComponent(orderId)}/mark-failed`, {
    method: 'POST',
    body: payload,
  });

export const fetchMyPaymentsApi = () =>
  apiRequest('/payments/my', { method: 'GET' });

export const fetchPaymentReceiptApi = (id) =>
  apiRequest(`/payments/${encodeURIComponent(id)}/receipt`, { method: 'GET' });

// ===== Admin Service Fee Management APIs =====
export const fetchAdminServicesApi = (businessId = '') => {
  const qs = businessId && businessId !== 'all' ? `?businessId=${encodeURIComponent(businessId)}` : '';
  return apiRequest(`/admin/services${qs}`, { method: 'GET' });
};

export const createAdminServiceApi = (payload) =>
  apiRequest('/admin/services', {
    method: 'POST',
    body: payload,
  });

export const updateAdminServiceApi = (serviceId, payload) =>
  apiRequest(`/admin/services/${encodeURIComponent(serviceId)}`, {
    method: 'PATCH',
    body: payload,
  });

export const deleteAdminServiceApi = (serviceId) =>
  apiRequest(`/admin/services/${encodeURIComponent(serviceId)}`, {
    method: 'DELETE',
  });

// ===== Single Global Admin Platform Management APIs =====
export const fetchAdminOverviewApi = () =>
  apiRequest('/admin/overview', { method: 'GET' });

export const fetchAdminBusinessRequestsApi = (status = 'all') =>
  apiRequest(`/admin/business-requests?status=${encodeURIComponent(status)}`, {
    method: 'GET',
  });

export const approveBusinessRequestApi = (requestId, payload = {}) =>
  apiRequest(`/admin/business-requests/${encodeURIComponent(requestId)}/approve`, {
    method: 'POST',
    body: payload,
  });

export const rejectBusinessRequestApi = (requestId, payload = {}) =>
  apiRequest(`/admin/business-requests/${encodeURIComponent(requestId)}/reject`, {
    method: 'POST',
    body: payload,
  });

export const fetchAdminBusinessesApi = () =>
  apiRequest('/admin/businesses', { method: 'GET' });

export const createAdminBusinessApi = (payload) =>
  apiRequest('/admin/businesses', {
    method: 'POST',
    body: payload,
  });

export const updateAdminBusinessApi = (businessId, payload) =>
  apiRequest(`/admin/businesses/${encodeURIComponent(businessId)}`, {
    method: 'PUT',
    body: payload,
  });

export const updateAdminBusinessStatusApi = (businessId, isActive) =>
  apiRequest(`/admin/businesses/${encodeURIComponent(businessId)}/status`, {
    method: 'PATCH',
    body: { isActive },
  });

export const fetchAdminBookingsApi = ({ businessId = 'all', status = 'all', q = '' } = {}) => {
  const qs = new URLSearchParams();
  if (businessId && businessId !== 'all') qs.set('businessId', businessId);
  if (status && status !== 'all') qs.set('status', status);
  if (q.trim()) qs.set('q', q.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`/admin/bookings${suffix}`, { method: 'GET' });
};

export const fetchAdminPaymentsApi = ({ businessId = 'all', status = 'all', q = '' } = {}) => {
  const qs = new URLSearchParams();
  if (businessId && businessId !== 'all') qs.set('businessId', businessId);
  if (status && status !== 'all') qs.set('status', status);
  if (q.trim()) qs.set('q', q.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest(`/admin/payments${suffix}`, { method: 'GET' });
};
