import { Router } from 'express';
import { businessRegistrationRateLimiter } from '../middleware/rateLimitMiddleware.js';
import {
  listCategories,
  listBusinesses,
  getBusinessById,
  getServiceSlots,
  submitBusinessRegistration,
} from '../controllers/businessController.js';

const router = Router();

router.get('/categories', listCategories);
router.post('/register', businessRegistrationRateLimiter, submitBusinessRegistration);
router.get('/', listBusinesses);
router.get('/:id', getBusinessById);
router.get('/:id/services/:serviceId/slots', getServiceSlots);

export default router;
