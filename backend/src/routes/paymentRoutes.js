import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { bookingRateLimiter } from '../middleware/rateLimitMiddleware.js';
import {
  createPaymentOrder,
  verifyPaymentAndBook,
  confirmDemoPayment,
  markPaymentFailedOrCancelled,
  getMyPayments,
  getPaymentReceipt,
} from '../controllers/paymentController.js';

const router = Router();

router.use(protect);

router.get('/my', getMyPayments);
router.get('/:id/receipt', getPaymentReceipt);
router.post('/create-order', bookingRateLimiter, createPaymentOrder);
router.post('/verify-and-book', bookingRateLimiter, verifyPaymentAndBook);
router.post('/demo/confirm', bookingRateLimiter, confirmDemoPayment);
router.post('/:orderId/mark-failed', markPaymentFailedOrCancelled);

export default router;
