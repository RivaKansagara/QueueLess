import { Router } from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  getAdminOverview,
  listBusinessRegistrationRequests,
  approveBusinessRegistrationRequest,
  rejectBusinessRegistrationRequest,
  listAdminBusinesses,
  createAdminBusiness,
  updateAdminBusiness,
  updateAdminBusinessStatus,
  listAdminBookings,
  listAdminPayments,
} from '../controllers/adminController.js';

const router = Router();

router.use(protect, requireRole('admin'));

router.get('/overview', getAdminOverview);

router.get('/business-requests', listBusinessRegistrationRequests);
router.post('/business-requests/:requestId/approve', approveBusinessRegistrationRequest);
router.post('/business-requests/:requestId/reject', rejectBusinessRegistrationRequest);

router.get('/businesses', listAdminBusinesses);
router.post('/businesses', createAdminBusiness);
router.put('/businesses/:businessId', updateAdminBusiness);
router.patch('/businesses/:businessId/status', updateAdminBusinessStatus);

router.get('/bookings', listAdminBookings);
router.get('/payments', listAdminPayments);

export default router;
