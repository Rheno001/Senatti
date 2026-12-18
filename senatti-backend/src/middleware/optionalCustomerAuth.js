import env from '../config/env.js';
import { CUSTOMER_SESSION_COOKIE, parseCookies, verifyCustomerToken } from '../utils/auth.js';
import { getCustomerById } from '../services/customer.service.js';

export default async function optionalCustomerAuth(req, res, next) {
  try {
    const token = parseCookies(req.headers.cookie)[CUSTOMER_SESSION_COOKIE] ||
      (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token || !env.CUSTOMER_AUTH_SECRET || env.CUSTOMER_AUTH_SECRET.length < 32) return next();
    const payload = verifyCustomerToken(token, env.CUSTOMER_AUTH_SECRET);
    if (!payload?.sub || payload.role !== 'customer') return next();
    const customer = await getCustomerById(payload.sub);
    if (customer && customer.sessionVersion === payload.sv) req.customer = customer;
    return next();
  } catch { return next(); }
}
