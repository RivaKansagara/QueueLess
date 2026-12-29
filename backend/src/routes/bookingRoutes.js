import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { bookingRateLimiter } from '../middleware/rateLimitMiddleware.js';
import {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  postponeBooking,
} from '../controllers/bookingController.js';
import { getBookingQrCode } from '../controllers/qrController.js';

const router = Router();

router.use(protect);

router.get('/my', getMyBookings);
router.post('/', bookingRateLimiter, createBooking);
router.get('/:id', getBookingById);
router.get('/:id/qr', getBookingQrCode);
router.post('/:id/cancel', cancelBooking);
router.post('/:id/postpone', postponeBooking);

export default router;
