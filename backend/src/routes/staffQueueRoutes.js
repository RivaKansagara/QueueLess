import { Router } from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  getStaffAssignedServices,
  getStaffServiceQueue,
  callNextToken,
  completeToken,
  markNoShowToken,
  recallToken,
} from '../controllers/staffQueueController.js';

const router = Router();

router.use(protect, requireRole('staff'));

router.get('/services', getStaffAssignedServices);
router.get('/queue', getStaffServiceQueue);
router.post('/queue/call-next', callNextToken);
router.post('/queue/:bookingId/complete', completeToken);
router.post('/queue/:bookingId/no-show', markNoShowToken);
router.post('/queue/:bookingId/recall', recallToken);

export default router;
