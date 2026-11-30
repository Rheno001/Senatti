import { Router } from 'express';
import requireAdminAuth from '../middleware/requireAdminAuth.js';
import { getWaitlistSubscribers } from '../controllers/waitlist.controller.js';

const router = Router();

router.use(requireAdminAuth);
router.get('/', getWaitlistSubscribers);

export default router;
