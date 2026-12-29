import { Router } from 'express';
import {
  requestRegisterOtp,
  verifyRegisterOtp,
  customerLogin,
  requestForgotPasswordOtp,
  verifyForgotPasswordOtp,
  resetCustomerPassword,
  staffLogin,
  resendOtp,
  getMe,
  logoutUser,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register/request-otp', requestRegisterOtp);
router.post('/register/verify-otp', verifyRegisterOtp);

router.post('/login', customerLogin);
router.post('/forgot-password/request-otp', requestForgotPasswordOtp);
router.post('/forgot-password/verify-otp', verifyForgotPasswordOtp);
router.post('/forgot-password/reset', resetCustomerPassword);

router.post('/staff/login', staffLogin);

router.post('/resend-otp', resendOtp);
router.get('/me', protect, getMe);
router.post('/logout', logoutUser);

export default router;
