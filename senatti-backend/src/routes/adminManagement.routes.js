import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import requireTrustedAdminOrigin from '../middleware/requireTrustedAdminOrigin.js';
import {
  createAdminUser,
  getAdminCustomerDetail,
  getAdminOverview,
  listAdminCustomers,
  listAdminEmailLogs,
  listAdminPayments,
  listAdminUsers,
  updateAdminCustomerStatus,
  updateAdminUserStatus,
} from '../controllers/adminManagement.controller.js';

const router = Router();

router.use(requireTrustedAdminOrigin, requireAdminAuth);

router.get('/overview', getAdminOverview);
router.get('/payments', listAdminPayments);
router.get('/customers', listAdminCustomers);
router.get('/customers/:id', getAdminCustomerDetail);
router.patch('/customers/:id/status', updateAdminCustomerStatus);
router.get('/email-logs', listAdminEmailLogs);
router.get('/admins', listAdminUsers);
router.post('/admins', createAdminUser);
router.patch('/admins/:id', updateAdminUserStatus);

export default router;
