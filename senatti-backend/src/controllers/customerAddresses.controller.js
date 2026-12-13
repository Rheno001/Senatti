import { z } from "zod";
import {
  addAddress,
  deleteAddress,
  listAddresses,
  updateAddress,
} from "../services/customer.service.js";
const shape = z.object({
  label: z.string().trim().min(1).max(50),
  recipientName: z.string().trim().min(1).max(160),
  phone: z.string().trim().min(5).max(32),
  line1: z.string().trim().min(1).max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(1).max(80),
  state: z.string().trim().min(1).max(80),
  postalCode: z.string().trim().max(20).optional(),
  country: z.string().trim().length(2).default("NG"),
  isDefault: z.boolean().optional(),
});
const bad = (r, p) =>
  r
    .status(400)
    .json({
      status: "error",
      message: "Invalid address.",
      errors: p.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
    });
export const getAddresses = async (req, res, next) => {
  try {
    res.json({ status: "success", data: await listAddresses(req.customer.id) });
  } catch (e) {
    next(e);
  }
};
export const createAddress = async (req, res, next) => {
  try {
    const p = shape.safeParse(req.body);
    if (!p.success) return bad(res, p);
    res
      .status(201)
      .json({
        status: "success",
        data: { address: await addAddress(req.customer.id, p.data) },
      });
  } catch (e) {
    next(e);
  }
};
export const patchAddress = async (req, res, next) => {
  try {
    const p = shape.partial().safeParse(req.body);
    if (!p.success) return bad(res, p);
    const a = await updateAddress(req.customer.id, req.params.id, p.data);
    if (!a)
      return res
        .status(404)
        .json({ status: "error", message: "Address not found." });
    res.json({ status: "success", data: { address: a } });
  } catch (e) {
    next(e);
  }
};
export const removeAddress = async (req, res, next) => {
  try {
    if (!(await deleteAddress(req.customer.id, req.params.id)))
      return res
        .status(404)
        .json({ status: "error", message: "Address not found." });
    res.status(204).end();
  } catch (e) {
    next(e);
  }
};
