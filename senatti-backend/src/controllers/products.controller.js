import { z } from "zod";
import { and, eq, desc } from "drizzle-orm";
import db from "../config/database.js";
import { products, productVariants } from "../../database/schema/index.js";
const product = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(1),
  collectionName: z.string().trim().min(1),
  lookNumber: z.number().int().positive().optional(),
  colourName: z.string().trim().optional(),
  colourHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  imageUrl: z
    .string()
    .trim()
    .max(2_500_000)
    .refine(
      (val) => !val || /^https?:\/\/\S+$/i.test(val) || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val),
      'Image must be a valid http(s) URL or PNG/JPEG/WEBP image'
    )
    .optional()
    .or(z.literal('')),
  priceMinor: z.number().int().min(0),
  currency: z.string().length(3).default("NGN"),
  story: z.string().max(10000).optional(),
  details: z.string().max(10000).optional(),
  isMadeToOrder: z.boolean().optional(),
  editionLimit: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});
const variant = z.object({
  sku: z.string().trim().min(1).max(80),
  size: z.string().trim().min(1).max(40),
  stockQty: z.number().int().min(0),
  reservedQty: z.number().int().min(0).optional(),
  priceOverrideMinor: z.number().int().min(0).nullable().optional(),
  isActive: z.boolean().optional(),
});
const invalid = (r, p) =>
  r
    .status(400)
    .json({
      status: "error",
      message: "Invalid product data.",
      errors: p.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
    });
async function shaped(rows) {
  return Promise.all(
    rows.map(async (p) => ({
      ...p,
      variants: await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, p.id)),
    })),
  );
}
export async function listPublic(req, res, next) {
  try {
    res.json({
      status: "success",
      data: await shaped(
        await db
          .select()
          .from(products)
          .where(eq(products.isActive, true))
          .orderBy(desc(products.createdAt)),
      ),
    });
  } catch (e) {
    next(e);
  }
}
export async function getPublic(req, res, next) {
  try {
    const r = await db
      .select()
      .from(products)
      .where(
        and(eq(products.slug, req.params.slug), eq(products.isActive, true)),
      )
      .limit(1);
    if (!r[0])
      return res
        .status(404)
        .json({ status: "error", message: "Product not found." });
    res.json({ status: "success", data: { product: (await shaped(r))[0] } });
  } catch (e) {
    next(e);
  }
}
export async function listAdmin(req, res, next) {
  try {
    res.json({
      status: "success",
      data: await shaped(
        await db.select().from(products).orderBy(desc(products.createdAt)),
      ),
    });
  } catch (e) {
    next(e);
  }
}
export async function create(req, res, next) {
  try {
    const p = product.safeParse(req.body);
    if (!p.success) return invalid(res, p);
    const [x] = await db.insert(products).values(p.data).returning();
    res.status(201).json({ status: "success", data: { product: x } });
  } catch (e) {
    if (e.code === "23505")
      return res
        .status(409)
        .json({ status: "error", message: "Product slug already exists." });
    next(e);
  }
}
export async function patch(req, res, next) {
  try {
    const p = product.partial().safeParse(req.body);
    if (!p.success) return invalid(res, p);
    const [x] = await db
      .update(products)
      .set(p.data)
      .where(eq(products.id, req.params.id))
      .returning();
    if (!x)
      return res
        .status(404)
        .json({ status: "error", message: "Product not found." });
    res.json({ status: "success", data: { product: x } });
  } catch (e) {
    next(e);
  }
}
export async function archive(req, res, next) {
  try {
    const [x] = await db
      .update(products)
      .set({ isActive: false })
      .where(eq(products.id, req.params.id))
      .returning();
    if (!x)
      return res
        .status(404)
        .json({ status: "error", message: "Product not found." });
    res.status(204).end();
  } catch (e) {
    next(e);
  }
}
export async function addVariant(req, res, next) {
  try {
    const p = variant.safeParse(req.body);
    if (!p.success) return invalid(res, p);
    const [x] = await db
      .insert(productVariants)
      .values({ ...p.data, productId: req.params.id })
      .returning();
    res.status(201).json({ status: "success", data: { variant: x } });
  } catch (e) {
    next(e);
  }
}
export async function patchVariant(req, res, next) {
  try {
    const p = variant.partial().safeParse(req.body);
    if (!p.success) return invalid(res, p);
    const [x] = await db
      .update(productVariants)
      .set(p.data)
      .where(
        and(
          eq(productVariants.id, req.params.variantId),
          eq(productVariants.productId, req.params.id),
        ),
      )
      .returning();
    if (!x)
      return res
        .status(404)
        .json({ status: "error", message: "Variant not found." });
    res.json({ status: "success", data: { variant: x } });
  } catch (e) {
    next(e);
  }
}
