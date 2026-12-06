import { Router } from 'express';
import { receiveResendWebhook } from '../controllers/webhooks.controller.js';

const router = Router();

router.post('/resend', receiveResendWebhook);

export default router;
