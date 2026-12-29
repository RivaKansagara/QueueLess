import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { profileUpdateRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { getCustomerProfile, updateCustomerProfile } from '../controllers/customerController.js';

const router = Router();

router.use(protect);
router.get('/profile', getCustomerProfile);
router.put('/profile', profileUpdateRateLimiter, updateCustomerProfile);

export default router;
