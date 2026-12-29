import { Router } from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  createStaff,
  listStaff,
  updateStaff,
  updateStaffStatus,
} from '../controllers/adminStaffController.js';

const router = Router();

router.use(protect, requireRole('admin', 'business_admin'));

router.post('/', createStaff);
router.get('/', listStaff);
router.put('/:staffId', updateStaff);
router.patch('/:staffId/status', updateStaffStatus);

export default router;
