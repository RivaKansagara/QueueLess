import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Phone,
  Mail,
  Lock,
  User,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Eye,
  EyeOff,
  Ticket,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Clock,
  KeyRound,
  ArrowLeft,
  X,
} from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { Logo } from '../components/common/Logo';
import {
  requestRegisterOtpApi,
  verifyRegisterOtpApi,
  customerLoginApi,
  requestForgotPasswordOtpApi,
  verifyForgotPasswordOtpApi,
  resetCustomerPasswordApi,
  resendOtpApi,
} from '../utils/apiClient';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    currentUser,
    setAuthenticatedCustomer,
    loginWithCredentials,
    getPendingBooking,
    clearPendingBooking,
    businesses,
    addToast,
  } = useQueue();

  // View from URL query (e.g. /login?mode=signup or /login?redirect=booking)
  const initialView = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';

  // Portal & Customer Sub-view State
  const [portalTab, setPortalTab] = useState('customer'); // 'customer' | 'staff'
  // customerView: 'signin' | 'signup' | 'register-otp' | 'forgot-email' | 'forgot-otp' | 'forgot-reset'
  const [customerView, setCustomerView] = useState(initialView);

  // Customer Auth & Registration State
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCustomerPassword, setShowCustomerPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [requiresPasswordSetup, setRequiresPasswordSetup] = useState(false);
  const [passwordSetupNotice, setPasswordSetupNotice] = useState('');
  const [signinSuccessBanner, setSigninSuccessBanner] = useState('');

  // Forgot Password / OTP State
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState(60);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  // Loading & Error States
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [customerErrors, setCustomerErrors] = useState({});

  // Staff / Admin Form State
  const [staffIdentifier, setStaffIdentifier] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isStaffLoggingIn, setIsStaffLoggingIn] = useState(false);
  const [staffErrors, setStaffErrors] = useState({});

  // Pending Booking inspection
  const [pendingBooking, setPendingBooking] = useState(null);

  const otpInputRefs = [
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
    useRef(null),
  ];

  // Check pending booking on mount
  useEffect(() => {
    const pending = getPendingBooking();
    if (pending) {
      setPendingBooking(pending);
      if (pending.customerPhone) setPhone(pending.customerPhone);
      if (pending.customerName) setFullName(pending.customerName);
      if (pending.customerEmail) setEmail(pending.customerEmail);
    }
  }, []);

  // Update view if URL mode param changes
  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'signup') {
      setCustomerView('signup');
      setPortalTab('customer');
      setCustomerErrors({});
      setRequiresPasswordSetup(false);
    } else if (mode === 'signin') {
      setCustomerView('signin');
      setPortalTab('customer');
      setCustomerErrors({});
      setRequiresPasswordSetup(false);
    }
  }, [searchParams]);

  // OTP Countdown timer for both Registration OTP and Forgot Password OTP views
  const isOtpView = customerView === 'register-otp' || customerView === 'forgot-otp';
  useEffect(() => {
    let interval = null;
    if (isOtpView && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOtpView, otpTimer]);

  // Redirect already-authenticated users cleanly
  useEffect(() => {
    if (currentUser) {
      if (pendingBooking && pendingBooking.returnUrl) {
        navigate(pendingBooking.returnUrl);
      } else {
        const nextPath = searchParams.get('next');
        if (nextPath && nextPath.startsWith('/')) {
          navigate(nextPath);
        } else if (currentUser.role === 'admin' || currentUser.role === 'business_admin') {
          navigate('/admin/dashboard');
        } else if (currentUser.role === 'staff') {
          navigate('/staff/dashboard');
        } else {
          navigate('/user/dashboard');
        }
      }
    }
  }, [currentUser, pendingBooking, navigate, searchParams]);

  const navigateAfterCustomerAuth = () => {
    const pending = getPendingBooking();
    if (pending && pending.returnUrl) {
      addToast({
        title: 'Resuming Booking',
        message: 'Signed in! Returning you directly to your booking.',
        type: 'success',
      });
      navigate(pending.returnUrl);
      return;
    }
    const nextPath = searchParams.get('next');
    navigate(nextPath && nextPath.startsWith('/') ? nextPath : '/user/dashboard');
  };

  // Switch customer sub-views safely
  const switchCustomerView = (nextView) => {
    setCustomerView(nextView);
    setCustomerErrors({});
    if (nextView !== 'signin') {
      setRequiresPasswordSetup(false);
      setSigninSuccessBanner('');
    }
    if (nextView !== 'forgot-reset') {
      setResetToken('');
    }
  };

  // Customer Sign In with Email + Password (No OTP on normal login)
  const handleCustomerLogin = async (e) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const errors = {};
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!customerPassword || customerPassword.trim().length === 0) {
      errors.password = 'Please enter your password.';
    }

    if (Object.keys(errors).length > 0) {
      setCustomerErrors(errors);
      return;
    }

    setCustomerErrors({});
    setRequiresPasswordSetup(false);
    setSigninSuccessBanner('');
    setIsLoggingIn(true);

    try {
      const res = await customerLoginApi({
        email: cleanEmail,
        password: customerPassword,
      });

      setCustomerPassword('');
      setAuthenticatedCustomer(res.user, res.token);
      navigateAfterCustomerAuth();
    } catch (err) {
      if (err.requiresPasswordSetup) {
        setRequiresPasswordSetup(true);
        setPasswordSetupNotice(err.message);
      }
      const targetField = err.field === 'email' || err.field === 'password' ? err.field : 'general';
      setCustomerErrors({ [targetField]: err.message });
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Customer Registration Step 1: Validate Full Name, Email, Mobile, Password, Confirm Password -> Send OTP
  const handleRegisterRequestOtp = async (e) => {
    e.preventDefault();
    if (isSendingOtp) return;

    const errors = {};
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');

    if (!fullName || fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name (minimum 2 characters).';
    }
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!cleanPhone || phoneDigits.length < 7 || phoneDigits.length > 15) {
      errors.phone = 'Please enter a valid mobile number.';
    }
    if (!customerPassword || customerPassword.trim().length < 6) {
      errors.password = 'Password must be at least 6 characters long.';
    }
    if (confirmPassword !== customerPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setCustomerErrors(errors);
      return;
    }

    setCustomerErrors({});
    setIsSendingOtp(true);

    try {
      const response = await requestRegisterOtpApi({
        name: fullName.trim(),
        email: cleanEmail,
        phone: cleanPhone,
        password: customerPassword,
        confirmPassword,
      });

      setCustomerView('register-otp');
      setOtpTimer(response?.cooldownSeconds || 60);
      setOtp(['', '', '', '', '', '']);

      addToast({
        title: 'Verification Code Sent',
        message: response?.message || `A 6-digit verification code was sent to ${cleanEmail}.`,
        type: 'info',
      });

      setTimeout(() => {
        otpInputRefs[0]?.current?.focus();
      }, 150);
    } catch (err) {
      if (err.retryAfterSeconds) {
        setOtpTimer(err.retryAfterSeconds);
      }
      const allowedFields = ['fullName', 'email', 'phone', 'password', 'confirmPassword'];
      const targetField = allowedFields.includes(err.field) ? err.field : 'general';
      setCustomerErrors({ [targetField]: err.message });
      addToast({
        title: 'Registration Notice',
        message: err.message,
        type: 'error',
      });
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Trigger Forgot Password / Legacy Password Setup OTP Request
  const triggerForgotPasswordOtp = async (rawEmail) => {
    const cleanEmail = (rawEmail || '').trim().toLowerCase();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setCustomerErrors({ email: 'Please enter a valid registered email address.' });
      return;
    }

    setCustomerErrors({});
    setIsSendingOtp(true);

    try {
      const response = await requestForgotPasswordOtpApi({ email: cleanEmail });
      setEmail(cleanEmail);
      setRequiresPasswordSetup(false);
      setCustomerView('forgot-otp');
      setOtpTimer(response?.cooldownSeconds || 60);
      setOtp(['', '', '', '', '', '']);

      addToast({
        title: 'Reset Code Sent',
        message: response?.message || `A 6-digit verification code was sent to ${cleanEmail}.`,
        type: 'info',
      });

      setTimeout(() => {
        otpInputRefs[0]?.current?.focus();
      }, 150);
    } catch (err) {
      if (err.retryAfterSeconds) {
        setOtpTimer(err.retryAfterSeconds);
      }
      const targetField = err.field === 'email' ? 'email' : 'general';
      setCustomerErrors({ [targetField]: err.message });
      addToast({
        title: 'Password Reset Notice',
        message: err.message,
        type: 'error',
      });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleForgotEmailSubmit = async (e) => {
    e.preventDefault();
    if (isSendingOtp) return;
    await triggerForgotPasswordOtp(email);
  };

  // Shared OTP digit handlers (6 digits)
  const handleOtpDigitChange = (index, value) => {
    const digit = value.replace(/[^0-9]/g, '').slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    if (digit && index < 5) {
      otpInputRefs[index + 1]?.current?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs[index - 1]?.current?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6);
    if (pasted) {
      const newOtp = ['', '', '', '', '', ''];
      for (let i = 0; i < pasted.length; i++) {
        newOtp[i] = pasted[i];
      }
      setOtp(newOtp);
      const nextIndex = Math.min(pasted.length, 5);
      otpInputRefs[nextIndex]?.current?.focus();
    }
  };

  // Verify OTP (Registration or Forgot Password)
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (isVerifyingOtp) return;

    const code = otp.join('');
    const cleanEmail = email.trim().toLowerCase();

    if (!/^\d{6}$/.test(code)) {
      setCustomerErrors({ otp: 'Please enter all 6 digits of the verification code.' });
      return;
    }

    setCustomerErrors({});
    setIsVerifyingOtp(true);

    try {
      if (customerView === 'register-otp') {
        const res = await verifyRegisterOtpApi({ email: cleanEmail, otp: code });
        setCustomerPassword('');
        setConfirmPassword('');
        setOtp(['', '', '', '', '', '']);
        setRequiresPasswordSetup(false);
        setPortalTab('customer');
        setCustomerView('signin');
        setSigninSuccessBanner(res?.message || 'Registration successful. Please log in.');

        const nextParams = new URLSearchParams(searchParams);
        if (nextParams.has('mode')) {
          nextParams.delete('mode');
          const qs = nextParams.toString();
          navigate(qs ? `/login?${qs}` : '/login', { replace: true });
        }

        addToast({
          title: 'Registration Complete',
          message: res?.message || 'Registration successful. Please log in.',
          type: 'success',
        });
      } else {
        const res = await verifyForgotPasswordOtpApi({ email: cleanEmail, otp: code });
        setResetToken(res.resetToken);
        setOtp(['', '', '', '', '', '']);
        setNewPassword('');
        setConfirmNewPassword('');
        setCustomerView('forgot-reset');
        addToast({
          title: 'Email Verified',
          message: 'OTP verified. Create your new password below.',
          type: 'success',
        });
      }
    } catch (err) {
      setCustomerErrors({ otp: err.message });
      addToast({
        title: 'Verification Failed',
        message: err.message,
        type: 'error',
      });
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Resend OTP handler with backend cooldown
  const handleResendOtp = async () => {
    if (isResendingOtp || otpTimer > 0) return;
    setIsResendingOtp(true);
    setCustomerErrors({});

    try {
      const cleanEmail = email.trim().toLowerCase();
      const purpose = customerView === 'register-otp' ? 'register' : 'reset_password';
      const res = await resendOtpApi({ email: cleanEmail, purpose });
      setOtpTimer(res?.cooldownSeconds || 60);
      setOtp(['', '', '', '', '', '']);
      addToast({
        title: 'New Verification Code Sent',
        message: res?.message || `A new 6-digit verification code was sent to ${cleanEmail}.`,
        type: 'info',
      });
      setTimeout(() => otpInputRefs[0]?.current?.focus(), 100);
    } catch (err) {
      if (err.retryAfterSeconds) {
        setOtpTimer(err.retryAfterSeconds);
      }
      setCustomerErrors({ otp: err.message });
      addToast({
        title: 'Resend Unavailable',
        message: err.message,
        type: 'warning',
      });
    } finally {
      setIsResendingOtp(false);
    }
  };

  // Complete Password Reset (Forgot Password Step 3)
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (isResettingPassword) return;

    const errors = {};
    if (!newPassword || newPassword.trim().length < 6) {
      errors.newPassword = 'New password must be at least 6 characters long.';
    }
    if (confirmNewPassword !== newPassword) {
      errors.confirmNewPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setCustomerErrors(errors);
      return;
    }

    setCustomerErrors({});
    setIsResettingPassword(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await resetCustomerPasswordApi({
        email: cleanEmail,
        resetToken,
        newPassword,
        confirmPassword: confirmNewPassword,
      });

      setResetToken('');
      setNewPassword('');
      setConfirmNewPassword('');
      setCustomerPassword('');
      setCustomerView('signin');
      setSigninSuccessBanner(
        res?.message || 'Password updated successfully. Sign in with your new password.'
      );

      addToast({
        title: 'Password Updated',
        message: 'You can now sign in with your new password.',
        type: 'success',
      });
    } catch (err) {
      const targetField =
        err.field === 'newPassword' || err.field === 'confirmPassword' ? err.field : 'general';
      setCustomerErrors({ [targetField]: err.message });
      addToast({
        title: 'Password Reset Failed',
        message: err.message,
        type: 'error',
      });
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Handle Staff / Admin Credentials Submit (Unchanged)
  const handleStaffSubmit = async (e) => {
    e.preventDefault();
    if (isStaffLoggingIn) return;
    const errors = {};

    const cleanEmail = (staffIdentifier || '').trim().toLowerCase();

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      errors.identifier = 'Please enter a valid corporate email address.';
    }
    if (!staffPassword || staffPassword.trim().length < 4) {
      errors.password = 'Please enter your password.';
    }

    if (Object.keys(errors).length > 0) {
      setStaffErrors(errors);
      return;
    }

    setStaffErrors({});
    setIsStaffLoggingIn(true);

    try {
      const user = await loginWithCredentials({
        identifier: cleanEmail,
        password: staffPassword,
      });

      const nextPath = searchParams.get('next');
      if (nextPath && nextPath.startsWith('/')) {
        navigate(nextPath);
        return;
      }

      if (user) {
        switch (user.role) {
          case 'admin':
          case 'business_admin':
            navigate('/admin/dashboard');
            break;
          case 'staff':
            navigate('/staff/dashboard');
            break;
          default:
            navigate('/user/dashboard');
            break;
        }
      }
    } catch (err) {
      setStaffErrors({
        form: err.message || 'Invalid email or password.',
      });
    } finally {
      setIsStaffLoggingIn(false);
    }
  };

  // Target business for pending booking banner
  const pendingBiz =
    pendingBooking && businesses
      ? businesses.find((b) => b.id === pendingBooking.businessId) || businesses[0]
      : null;

  // Shared 6-digit OTP verification section for both Registration & Forgot Password
  const renderOtpVerificationScreen = ({ isRegistration }) => (
    <form onSubmit={handleVerifyOtp} className="space-y-5">
      <div className="text-center space-y-1">
        <div className="w-12 h-12 rounded-2xl bg-[#EAF2FF] text-[#2563EB] flex items-center justify-center mx-auto mb-2">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-[#14213D]">
          {isRegistration ? 'Verify Your Email Address' : 'Verify Password Reset Code'}
        </h3>
        <p className="text-xs text-[#64748B]">
          We sent a 6-digit code to <span className="font-bold text-[#14213D]">{email}</span>
        </p>
        <button
          type="button"
          onClick={() => switchCustomerView(isRegistration ? 'signup' : 'forgot-email')}
          className="text-[11px] font-bold text-[#2563EB] hover:underline"
        >
          {isRegistration ? 'Edit Registration Details' : 'Change Email Address'}
        </button>
      </div>

      {/* 6-Digit Inputs */}
      <div className="flex justify-center gap-2 sm:gap-2.5 my-4" onPaste={handleOtpPaste}>
        {otp.map((digit, idx) => (
          <input
            key={idx}
            ref={otpInputRefs[idx]}
            type="text"
            inputMode="numeric"
            maxLength={1}
            aria-label={`OTP digit ${idx + 1}`}
            value={digit}
            onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
            className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black rounded-2xl border ${
              customerErrors.otp ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200 bg-[#F7F9FC]'
            } focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#EAF2FF] outline-none transition-all text-[#14213D]`}
          />
        ))}
      </div>

      {customerErrors.otp && (
        <p className="text-center text-xs text-rose-500 font-semibold flex items-center justify-center gap-1">
          <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.otp}
        </p>
      )}

      {/* Expiry Guidance Notice */}
      <div className="p-3 rounded-2xl bg-[#EAF2FF]/60 border border-[#2563EB]/20 flex items-center gap-2.5">
        <Sparkles className="w-4 h-4 text-[#2563EB] flex-shrink-0" />
        <span className="text-[11px] text-[#14213D]">
          Check your inbox and enter the 6-digit code. Verification codes expire after 5 minutes.
        </span>
      </div>

      {/* Resend Code Option */}
      <div className="text-center text-xs text-[#64748B]">
        {otpTimer > 0 ? (
          <span className="flex items-center justify-center gap-1 text-[11px]">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            Resend code in <strong className="text-[#14213D]">{otpTimer}s</strong>
          </span>
        ) : (
          <button
            type="button"
            disabled={isResendingOtp}
            onClick={handleResendOtp}
            className="font-bold text-[#2563EB] hover:underline disabled:opacity-60 flex items-center justify-center gap-1 mx-auto text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isResendingOtp ? 'Sending...' : 'Resend Code'}</span>
          </button>
        )}
      </div>

      {/* Verify Button */}
      <button
        type="submit"
        disabled={isVerifyingOtp}
        className="w-full py-4 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs tracking-wider uppercase shadow-soft transition-all flex items-center justify-center gap-2 group"
      >
        {isVerifyingOtp ? (
          <>
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>Verifying...</span>
          </>
        ) : (
          <>
            <span>
              {isRegistration ? 'Verify & Complete Registration' : 'Verify & Continue'}
            </span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </>
        )}
      </button>
    </form>
  );

  return (
    <div className="min-h-screen bg-[#F7F9FC] py-12 sm:py-16 flex items-center justify-center px-4 relative overflow-hidden">
      {/* Subtle architectural backdrop accents */}
      <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-[#EAF2FF]/50 blur-3xl -z-10 pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full bg-[#EAF2FF]/50 blur-3xl -z-10 pointer-events-none" />

      <div className="w-full max-w-xl z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="bg-white rounded-2xl p-6 sm:p-9 border border-slate-200 shadow-soft-lg space-y-6"
        >
          {/* Header */}
          <div className="text-center">
            <Logo size="normal" className="justify-center mb-3" />
            <h1 className="text-2xl sm:text-3xl font-display font-black text-[#14213D]">
              Welcome to QueueLess
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1.5">
              Skip the line. Book digital tokens and track queues virtually.
            </p>
          </div>

          {/* Pending Booking Information Banner (if redirected from booking action) */}
          {pendingBooking && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-2xl bg-gradient-to-r from-[#EAF2FF]/90 via-[#F7F9FC] to-[#EAF2FF]/90 border border-[#2563EB]/30 shadow-sm relative overflow-hidden"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                  <Ticket className="w-5 h-5" />
                </div>
                <div className="flex-1 pr-6">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2563EB] bg-white px-2 py-0.5 rounded-full border border-[#2563EB]/15">
                      Booking In Progress
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#14213D] mt-1">
                    Sign in to confirm your token at {pendingBiz?.name || 'your venue'}
                  </h4>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Your selected service & counter are saved. Sign in or create an account to instantly generate your live ticket pass.
                  </p>
                </div>
                <button
                  onClick={() => {
                    clearPendingBooking();
                    setPendingBooking(null);
                  }}
                  title="Dismiss booking reservation"
                  className="absolute top-3 right-3 p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-white/60 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Segmented Top Tabs: Customer Portal vs Staff & Management */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#F7F9FC] border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setPortalTab('customer');
                setCustomerErrors({});
              }}
              className={`py-3 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                portalTab === 'customer'
                  ? 'bg-white text-[#14213D] shadow-soft border border-slate-200/70'
                  : 'text-[#64748B] hover:text-[#14213D]'
              }`}
            >
              <Mail className={`w-4 h-4 ${portalTab === 'customer' ? 'text-[#2563EB]' : 'text-gray-400'}`} />
              <div className="text-left leading-tight">
                <span className="block font-bold">Customer Portal</span>
                <span className="block text-[9px] font-normal text-gray-500">Email & Password</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setPortalTab('staff');
                setStaffErrors({});
              }}
              className={`py-3 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                portalTab === 'staff'
                  ? 'bg-white text-[#14213D] shadow-soft border border-slate-200/70'
                  : 'text-[#64748B] hover:text-[#14213D]'
              }`}
            >
              <ShieldCheck className={`w-4 h-4 ${portalTab === 'staff' ? 'text-[#2563EB]' : 'text-gray-400'}`} />
              <div className="text-left leading-tight">
                <span className="block font-bold">Staff & Admin</span>
                <span className="block text-[9px] font-normal text-gray-500">Corporate Login</span>
              </div>
            </button>
          </div>

          {/* PORTAL TAB 1: CUSTOMER ACCESS */}
          {portalTab === 'customer' && (
            <div className="space-y-5">
              {/* VIEW A: CUSTOMER SIGN IN (EMAIL + PASSWORD) */}
              {customerView === 'signin' && (
                <form onSubmit={handleCustomerLogin} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <span className="text-xs font-bold text-[#14213D]">
                      Sign In with Email & Password
                    </span>
                    <button
                      type="button"
                      onClick={() => switchCustomerView('signup')}
                      className="text-xs font-bold text-[#2563EB] hover:underline"
                    >
                      New Customer? Sign Up
                    </button>
                  </div>

                  {signinSuccessBanner && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>{signinSuccessBanner}</span>
                    </div>
                  )}

                  {/* Email Address / User ID */}
                  <div>
                    <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                      Email Address / User ID <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setRequiresPasswordSetup(false);
                        }}
                        placeholder="you@example.com"
                        className={`w-full pl-10 pr-4 py-3 bg-[#F7F9FC] border ${
                          customerErrors.email ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                    </div>
                    {customerErrors.email && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.email}
                      </p>
                    )}
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block">
                        Password <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => switchCustomerView('forgot-email')}
                        className="text-[11px] font-bold text-[#2563EB] hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type={showCustomerPassword ? 'text' : 'password'}
                        value={customerPassword}
                        onChange={(e) => setCustomerPassword(e.target.value)}
                        placeholder="Enter your password"
                        className={`w-full pl-10 pr-10 py-3 bg-[#F7F9FC] border ${
                          customerErrors.password ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCustomerPassword(!showCustomerPassword)}
                        aria-label={showCustomerPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600"
                      >
                        {showCustomerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {customerErrors.password && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.password}
                      </p>
                    )}
                  </div>

                  {/* Legacy customer password setup prompt */}
                  {requiresPasswordSetup && (
                    <div className="p-3.5 rounded-xl bg-[#EAF2FF]/80 border border-[#2563EB]/30 space-y-2.5">
                      <div className="flex items-start gap-2 text-xs text-[#14213D]">
                        <KeyRound className="w-4 h-4 text-[#2563EB] flex-shrink-0 mt-0.5" />
                        <span>{passwordSetupNotice}</span>
                      </div>
                      <button
                        type="button"
                        disabled={isSendingOtp}
                        onClick={() => triggerForgotPasswordOtp(email)}
                        className="w-full py-2.5 px-3 rounded-xl bg-[#14213D] hover:bg-[#2563EB] disabled:opacity-60 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2"
                      >
                        {isSendingOtp ? (
                          <>
                            <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Sending Verification OTP...</span>
                          </>
                        ) : (
                          <>
                            <span>Set Up Password via Email OTP</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {customerErrors.general && !requiresPasswordSetup && (
                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" /> {customerErrors.general}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isLoggingIn}
                    className="w-full py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs tracking-wider uppercase shadow-soft transition-all flex items-center justify-center gap-2 group"
                  >
                    {isLoggingIn ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <>
                        <span>{pendingBooking ? 'Sign In & Continue Booking' : 'Login'}</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* VIEW B: CUSTOMER REGISTRATION (DETAILS + PASSWORD + CONFIRM PASSWORD -> OTP) */}
              {customerView === 'signup' && (
                <form onSubmit={handleRegisterRequestOtp} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <span className="text-xs font-bold text-[#14213D]">
                      Register New Customer Account
                    </span>
                    <button
                      type="button"
                      onClick={() => switchCustomerView('signin')}
                      className="text-xs font-bold text-[#2563EB] hover:underline"
                    >
                      Already have account? Sign In
                    </button>
                  </div>

                  {/* Full Name */}
                  <div>
                    <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className={`w-full pl-10 pr-4 py-3 bg-[#F7F9FC] border ${
                          customerErrors.fullName ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                    </div>
                    {customerErrors.fullName && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.fullName}
                      </p>
                    )}
                  </div>

                  {/* Email Address */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block">
                        Email Address <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[10px] text-[#64748B]">6-digit OTP verification</span>
                    </div>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className={`w-full pl-10 pr-4 py-3 bg-[#F7F9FC] border ${
                          customerErrors.email ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                    </div>
                    {customerErrors.email && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.email}
                      </p>
                    )}
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block">
                        Mobile Number <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[10px] text-[#64748B]">For queue alerts</span>
                    </div>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className={`w-full pl-10 pr-4 py-3 bg-[#F7F9FC] border ${
                          customerErrors.phone ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                    </div>
                    {customerErrors.phone && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.phone}
                      </p>
                    )}
                  </div>

                  {/* Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                        Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                        <input
                          type={showCustomerPassword ? 'text' : 'password'}
                          value={customerPassword}
                          onChange={(e) => setCustomerPassword(e.target.value)}
                          placeholder="Min. 6 characters"
                          className={`w-full pl-10 pr-10 py-3 bg-[#F7F9FC] border ${
                            customerErrors.password ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                          } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCustomerPassword(!showCustomerPassword)}
                          aria-label={showCustomerPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600"
                        >
                          {showCustomerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {customerErrors.password && (
                        <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.password}
                        </p>
                      )}
                    </div>

                    {/* Confirm Password */}
                    <div>
                      <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                        Confirm Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className={`w-full pl-10 pr-10 py-3 bg-[#F7F9FC] border ${
                            customerErrors.confirmPassword
                              ? 'border-rose-300 ring-2 ring-rose-100'
                              : 'border-slate-200'
                          } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {customerErrors.confirmPassword && (
                        <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.confirmPassword}
                        </p>
                      )}
                    </div>
                  </div>

                  {customerErrors.general && (
                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" /> {customerErrors.general}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSendingOtp}
                    className="w-full py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs tracking-wider uppercase shadow-soft transition-all flex items-center justify-center gap-2 group"
                  >
                    {isSendingOtp ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Sending Verification Code...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue to Verification</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* VIEW C: REGISTRATION OTP VERIFICATION SCREEN */}
              {customerView === 'register-otp' &&
                renderOtpVerificationScreen({ isRegistration: true })}

              {/* VIEW D: FORGOT PASSWORD STEP 1 – ENTER REGISTERED EMAIL */}
              {customerView === 'forgot-email' && (
                <form onSubmit={handleForgotEmailSubmit} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <span className="text-xs font-bold text-[#14213D]">
                      Forgot / Set Up Customer Password
                    </span>
                    <button
                      type="button"
                      onClick={() => switchCustomerView('signin')}
                      className="text-xs font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>

                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Enter your registered customer email address. We will send a 6-digit verification code so you can create a new password.
                  </p>

                  <div>
                    <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                      Registered Email Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className={`w-full pl-10 pr-4 py-3 bg-[#F7F9FC] border ${
                          customerErrors.email ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                    </div>
                    {customerErrors.email && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.email}
                      </p>
                    )}
                  </div>

                  {customerErrors.general && (
                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" /> {customerErrors.general}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSendingOtp}
                    className="w-full py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs tracking-wider uppercase shadow-soft transition-all flex items-center justify-center gap-2 group"
                  >
                    {isSendingOtp ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Sending Reset OTP...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Reset Code</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* VIEW E: FORGOT PASSWORD STEP 2 – OTP VERIFICATION */}
              {customerView === 'forgot-otp' &&
                renderOtpVerificationScreen({ isRegistration: false })}

              {/* VIEW F: FORGOT PASSWORD STEP 3 – CREATE NEW PASSWORD */}
              {customerView === 'forgot-reset' && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <span className="text-xs font-bold text-[#14213D]">
                      Create New Password
                    </span>
                    <button
                      type="button"
                      onClick={() => switchCustomerView('signin')}
                      className="text-xs font-bold text-[#2563EB] hover:underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>
                      Email verified for <strong className="font-bold">{email}</strong>. Set your new password below.
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                      New Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className={`w-full pl-10 pr-10 py-3 bg-[#F7F9FC] border ${
                          customerErrors.newPassword
                            ? 'border-rose-300 ring-2 ring-rose-100'
                            : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {customerErrors.newPassword && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.newPassword}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                      Confirm New Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type={showConfirmNewPassword ? 'text' : 'password'}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className={`w-full pl-10 pr-10 py-3 bg-[#F7F9FC] border ${
                          customerErrors.confirmNewPassword
                            ? 'border-rose-300 ring-2 ring-rose-100'
                            : 'border-slate-200'
                        } rounded-xl font-medium text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                        aria-label={showConfirmNewPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600"
                      >
                        {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {customerErrors.confirmNewPassword && (
                      <p className="text-[11px] text-rose-500 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {customerErrors.confirmNewPassword}
                      </p>
                    )}
                  </div>

                  {customerErrors.general && (
                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" /> {customerErrors.general}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isResettingPassword}
                    className="w-full py-3.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs tracking-wider uppercase shadow-soft transition-all flex items-center justify-center gap-2 group"
                  >
                    {isResettingPassword ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <span>Update Password</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* PORTAL TAB 2: STAFF & MANAGEMENT (PASSWORD LOGIN) */}
          {portalTab === 'staff' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-2xl bg-[#EAF2FF]/60 border border-[#2563EB]/15 flex items-start gap-2.5 text-xs text-[#14213D]">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Organization Staff & Admin Login</span>
                  <span className="text-[11px] text-slate-600 block mt-0.5">
                    Sign in with your assigned business email and password. Access is isolated to your organization.
                  </span>
                </div>
              </div>

              {/* Staff & Admin Credentials Form */}
              <form onSubmit={handleStaffSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block mb-1">
                    Corporate Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      value={staffIdentifier}
                      onChange={(e) => setStaffIdentifier(e.target.value)}
                      placeholder="staff@yourbusiness.com"
                      className={`w-full pl-10 pr-4 py-3 bg-[#F7F9FC] border ${
                        staffErrors.identifier ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                      } rounded-xl font-bold text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                    />
                  </div>
                  {staffErrors.identifier && (
                    <p className="text-[11px] text-rose-500 font-semibold mt-1">
                      {staffErrors.identifier}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-[#14213D] uppercase tracking-wider block">
                      Password
                    </label>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`w-full pl-10 pr-10 py-3 bg-[#F7F9FC] border ${
                        staffErrors.password ? 'border-rose-300 ring-2 ring-rose-100' : 'border-slate-200'
                      } rounded-xl font-bold text-xs text-[#0f192e] focus:bg-white focus:border-[#2563EB] outline-none transition-all`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {staffErrors.password && (
                    <p className="text-[11px] text-rose-500 font-semibold mt-1">
                      {staffErrors.password}
                    </p>
                  )}
                </div>

                {staffErrors.form && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{staffErrors.form}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isStaffLoggingIn}
                  className="w-full py-4 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-bold text-xs tracking-wider uppercase shadow-soft transition-all flex items-center justify-center gap-2 group"
                >
                  {isStaffLoggingIn ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In to Workstation</span>
                      <ArrowRight className="w-4 h-4 text-[#EAF2FF] transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* Venue Partner Registration Link */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EAF2FF]/50 via-[#F7F9FC] to-[#EAF2FF]/50 border border-slate-200 text-center">
            <span className="text-xs font-bold text-[#14213D] block">
              Are you a clinic, bank branch, salon, or civic office?
            </span>
            <Link
              to="/register-business"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2563EB] hover:underline mt-1"
            >
              <span>Register Your Business for Touchless Queues</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <p className="text-[10px] text-center text-[#64748B]/80 leading-normal">
            QueueLess Security: Encrypted password authentication, email OTP verification, and role-isolated sessions.
          </p>
        </motion.div>
      </div>
    </div>
  );
};
