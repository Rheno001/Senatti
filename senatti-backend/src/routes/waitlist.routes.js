import { Router } from 'express';
import {
  joinWaitlist,
  unsubscribeFromWaitlist,
} from '../controllers/waitlist.controller.js';

const router = Router();

router.post('/', joinWaitlist);
router.get('/unsubscribe', unsubscribeFromWaitlist);
router.post('/unsubscribe', unsubscribeFromWaitlist);

export default router;
