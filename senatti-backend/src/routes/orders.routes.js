import { Router } from 'express';
import requireCustomerAuth from '../middleware/requireCustomerAuth.js';
import {
  cancel,
  checkout,
  detail,
  list,
  quote,
  verify,
} from '../controllers/orders.controller.js';

const router = Router();

router.post('/checkout/quote', requireCustomerAuth, quote);
router.post('/checkout', requireCustomerAuth, checkout);
router.get('/orders', requireCustomerAuth, list);
router.get('/orders/:id', requireCustomerAuth, detail);
router.post('/orders/:id/verify-payment', requireCustomerAuth, verify);
router.post('/orders/:id/cancel', requireCustomerAuth, cancel);

export default router;
