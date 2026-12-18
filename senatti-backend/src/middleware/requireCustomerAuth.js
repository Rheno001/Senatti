import env from "../config/env.js";
import {
  CUSTOMER_SESSION_COOKIE,
  parseCookies,
  verifyCustomerToken,
} from "../utils/auth.js";
import { getCustomerById } from "../services/customer.service.js";
export default async function requireCustomerAuth(req, res, next) {
  try {
    if (!env.CUSTOMER_AUTH_SECRET || env.CUSTOMER_AUTH_SECRET.length < 32)
      return res
        .status(503)
        .json({
          status: "error",
          message: "Customer authentication is not configured.",
        });
    const token =
      parseCookies(req.headers.cookie)[CUSTOMER_SESSION_COOKIE] ||
      (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const payload = verifyCustomerToken(token, env.CUSTOMER_AUTH_SECRET);
    if (!payload?.sub || payload.role !== 'customer')
      return res
        .status(401)
        .json({ status: "error", message: "Authentication required." });
    const customer = await getCustomerById(payload.sub);
    if (!customer || customer.sessionVersion !== payload.sv)
      return res
        .status(401)
        .json({ status: "error", message: "Session is invalid or expired." });
    req.customer = customer;
    next();
  } catch (error) {
    next(error);
  }
}
