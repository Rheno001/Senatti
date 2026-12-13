import { Router } from 'express';
import { receivePaystackWebhook, receiveResendWebhook } from '../controllers/webhooks.controller.js';

const router = Router();

router.post('/resend', receiveResendWebhook);
router.post('/paystack', receivePaystackWebhook);

export default router;
