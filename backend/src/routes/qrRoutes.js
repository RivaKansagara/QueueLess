import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { qrValidateRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateQrCheckIn } from '../controllers/qrController.js';

const router = Router();

router.use(protect);
router.post('/validate', qrValidateRateLimiter, validateQrCheckIn);

export default router;
