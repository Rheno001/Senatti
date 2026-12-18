import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import requireTrustedAdminOrigin from '../middleware/requireTrustedAdminOrigin.js';
import requireShopEnabled from '../middleware/requireShopEnabled.js';
import { getWaitlistSubscribers, inviteWaitlistSubscriber } from '../controllers/waitlist.controller.js';

const router = Router();

router.use(requireTrustedAdminOrigin, requireAdminAuth);
router.get('/', getWaitlistSubscribers);
router.post('/:id/invite', requireShopEnabled, requireTrustedAdminOrigin, inviteWaitlistSubscriber);

export default router;
