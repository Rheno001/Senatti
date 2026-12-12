import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import requireTrustedAdminOrigin from '../middleware/requireTrustedAdminOrigin.js';
import { getWaitlistSubscribers } from '../controllers/waitlist.controller.js';

const router = Router();

router.use(requireTrustedAdminOrigin, requireAdminAuth);
router.get('/', getWaitlistSubscribers);

export default router;
