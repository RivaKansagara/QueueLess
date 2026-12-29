import { Router } from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  listAdminServices,
  createAdminService,
  updateAdminService,
  deleteAdminService,
} from '../controllers/adminServiceController.js';

const router = Router();

router.use(protect, requireRole('admin', 'business_admin'));

router.get('/', listAdminServices);
router.post('/', createAdminService);
router.patch('/:serviceId', updateAdminService);
router.delete('/:serviceId', deleteAdminService);

export default router;
