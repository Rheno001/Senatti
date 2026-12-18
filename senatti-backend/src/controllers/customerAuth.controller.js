import { z } from "zod";
import env from "../config/env.js";
import { CUSTOMER_SESSION_COOKIE, signCustomerToken } from "../utils/auth.js";
import {
  authenticateCustomer,
  createResetToken,
  registerCustomer,
  resetPassword,
  updateCustomer,
} from "../services/customer.service.js";
import {
  sendCustomerPasswordResetEmail,
  sendCustomerWelcomeEmail,
} from "../services/email.service.js";
import { clearSessionCookieOptions, sessionCookieOptions } from '../utils/cookieOptions.js';
const creds = z.object({
  email: z.string().trim().email(),
  password: z.string().min(12).max(200),
});
const profile = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(32).optional(),
});
const cookie = () => sessionCookieOptions('/api/v1');
const issue = (res, c) => {
  const token = signCustomerToken(
    { sub: c.id, sv: c.sessionVersion },
    env.CUSTOMER_AUTH_SECRET,
  );
  res.cookie(CUSTOMER_SESSION_COOKIE, token, cookie());
  return { customer: c, token };
};
const invalid = (res, p) =>
  res
    .status(400)
    .json({
      status: "error",
      message: "Invalid request.",
      errors: p.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
    });
export async function register(req, res, next) {
  try {
    if (!env.CUSTOMER_AUTH_SECRET || env.CUSTOMER_AUTH_SECRET.length < 32)
      return res
        .status(503)
        .json({
          status: "error",
          message: "Customer authentication is not configured.",
        });
    const p = creds
      .extend({
        firstName: z.string().trim().min(1).max(80),
        lastName: z.string().trim().min(1).max(80),
        phone: z.string().trim().max(32).optional(),
        inviteToken: z.string().min(20).max(200).optional(),
      })
      .safeParse(req.body);
    if (!p.success) return invalid(res, p);
    const { customer: c, token } = issue(res, await registerCustomer(p.data));
    sendCustomerWelcomeEmail({ to: c.email, firstName: c.firstName }).catch(() => undefined);
    res.status(201).json({ status: "success", data: { customer: c, token } });
  } catch (e) {
    next(e);
  }
}
export async function login(req, res, next) {
  try {
    const p = creds.safeParse(req.body);
    if (!p.success) return invalid(res, p);
    const c = await authenticateCustomer(p.data);
    if (!c)
      return res
        .status(401)
        .json({ status: "error", message: "Invalid email or password." });
    const { customer, token } = issue(res, c);
    res.json({ status: "success", data: { customer, token } });
  } catch (e) {
    next(e);
  }
}
export async function logout(req, res, next) {
  try {
    await updateCustomer(req.customer.id, {
      sessionVersion: req.customer.sessionVersion + 1,
    });
    res.clearCookie(CUSTOMER_SESSION_COOKIE, clearSessionCookieOptions('/api/v1'));
    res.json({ status: "success", message: "Signed out." });
  } catch (e) {
    next(e);
  }
}
export const me = (req, res) =>
  res.json({ status: "success", data: { customer: req.customer } });
export async function updateMe(req, res, next) {
  try {
    const p = profile.safeParse(req.body);
    if (!p.success) return invalid(res, p);
    res.json({
      status: "success",
      data: { customer: await updateCustomer(req.customer.id, p.data) },
    });
  } catch (e) {
    next(e);
  }
}
export async function forgotPassword(req, res, next) {
  try {
    if (!env.CUSTOMER_AUTH_SECRET || env.CUSTOMER_AUTH_SECRET.length < 32) {
      return res.status(503).json({
        status: "error",
        message: "Customer authentication is not configured.",
      });
    }
    const p = z.string().trim().email().safeParse(req.body?.email);
    if (!p.success) return invalid(res, p);
    const result = await createResetToken(p.data, env.CUSTOMER_AUTH_SECRET);
    if (result) {
      sendCustomerPasswordResetEmail({
        to: result.customer.email,
        firstName: result.customer.firstName,
        resetToken: result.token,
      }).catch(() => undefined);
    }
    const body = {
      status: "success",
      message: "If the account exists, reset instructions have been sent.",
    };
    if (result && env.NODE_ENV === "development") {
      body.data = { developmentResetToken: result.token };
    }
    res.json(body);
  } catch (e) {
    next(e);
  }
}
export async function resetCustomerPassword(req,res,next){try{const p=z.object({token:z.string().min(20),password:z.string().min(12).max(200)}).safeParse(req.body);if(!p.success)return invalid(res,p);await resetPassword(p.data.token,p.data.password,env.CUSTOMER_AUTH_SECRET);res.json({status:'success',message:'Password reset successfully.'})}catch(e){next(e)}}
