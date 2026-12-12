import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import requireTrustedAdminOrigin from '../middleware/requireTrustedAdminOrigin.js';
import {
  createVoucher,
  getVoucher,
  getVouchers,
  lookupVoucher,
  redeemExistingVoucher,
  revokeExistingVoucher,
} from '../controllers/adminVouchers.controller.js';

const router = Router();

router.use(requireTrustedAdminOrigin, requireAdminAuth);
router.post('/lookup', lookupVoucher);
router.post('/', createVoucher);
router.get('/', getVouchers);
router.get('/:id', getVoucher);
router.post('/:id/redeem', redeemExistingVoucher);
router.post('/:id/revoke', revokeExistingVoucher);

export default router;
