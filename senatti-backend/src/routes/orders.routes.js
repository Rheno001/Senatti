import { Router } from 'express';
import requireCustomerAuth from '../middleware/requireCustomerAuth.js';
import optionalCustomerAuth from '../middleware/optionalCustomerAuth.js';
import {
  cancel,
  checkout,
  detail,
  list,
  quote,
  verify,
} from '../controllers/orders.controller.js';

const router = Router();

router.post('/checkout/quote', optionalCustomerAuth, quote);
router.post('/checkout', optionalCustomerAuth, checkout);
router.get('/orders', requireCustomerAuth, list);
router.get('/orders/:id', optionalCustomerAuth, detail);
router.post('/orders/:id/verify-payment', optionalCustomerAuth, verify);
router.post('/orders/:id/cancel', optionalCustomerAuth, cancel);

export default router;
