import crypto from 'node:crypto';
import { and, eq, gt, lte } from 'drizzle-orm';
import db from '../config/database.js';
import env from '../config/env.js';
import { cartItems, carts, productVariants, products } from '../../database/schema/index.js';
import { parseCookies } from '../utils/auth.js';

const MAX_ITEM_QUANTITY = 20;
const CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const generateToken = () => crypto.randomBytes(32).toString('base64url');
const hashToken = (value) => crypto.createHash('sha256').update(value).digest('hex');

export function computeMergedQuantity({ existingQty = 0, guestQty = 0, availableStock = 0, maxPerItem = MAX_ITEM_QUANTITY }) {
  const combined = Math.max(0, existingQty) + Math.max(0, guestQty);
  return Math.min(combined, Math.max(0, availableStock), maxPerItem);
}

export async function cleanupExpiredCarts(executor = db) {
  const updated = await executor
    .update(carts)
    .set({ status: 'abandoned' })
    .where(and(eq(carts.status, 'active'), lte(carts.expiresAt, new Date())))
    .returning({ id: carts.id });
  return updated.length;
}

function getGuestCartToken(req) {
  const headerToken = req.get('x-cart-token');
  if (headerToken) return headerToken;
  const cookies = req.cookies || parseCookies(req.headers?.cookie);
  return cookies.senatti_cart || null;
}

async function resolveCart(req, create = false) {
  const customerId = req.customer?.id;
  const guest = getGuestCartToken(req);
  const ownerFilter = customerId
    ? eq(carts.customerId, customerId)
    : guest
      ? eq(carts.guestTokenHash, hashToken(guest))
      : null;

  const existing = ownerFilter
    ? await db
        .select()
        .from(carts)
        .where(and(ownerFilter, eq(carts.status, 'active'), gt(carts.expiresAt, new Date())))
        .limit(1)
    : [];

  if (existing[0] || !create) {
    return { cart: existing[0] || null, token: null };
  }

  const rawToken = customerId ? null : generateToken();
  const [created] = await db
    .insert(carts)
    .values({
      customerId: customerId || null,
      guestTokenHash: rawToken ? hashToken(rawToken) : null,
      expiresAt: new Date(Date.now() + CART_TTL_MS),
    })
    .returning();

  return { cart: created, token: rawToken };
}

async function formatCartDetails(cartRow) {
  if (!cartRow) return null;
  const rows = await db
    .select({ item: cartItems, product: products, variant: productVariants })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .innerJoin(productVariants, eq(cartItems.variantId, productVariants.id))
    .where(eq(cartItems.cartId, cartRow.id));

  const items = rows.map((r) => ({
    ...r.item,
    productName: r.product.name,
    sku: r.variant.sku,
    size: r.variant.size,
    unitPriceMinor: r.item.unitPriceMinor,
    lineTotalMinor: r.item.unitPriceMinor * r.item.quantity,
  }));

  return {
    ...cartRow,
    items,
    subtotalMinor: items.reduce((sum, item) => sum + item.lineTotalMinor, 0),
  };
}

export async function get(req, res, next) {
  try {
    const { cart } = await resolveCart(req, false);
    return res.json({ status: 'success', data: { cart: await formatCartDetails(cart) } });
  } catch (err) {
    return next(err);
  }
}

export async function add(req, res, next) {
  try {
    const { variantId, quantity, measurements } = req.body || {};
    if (
      !/^[0-9a-f-]{36}$/i.test(String(variantId || '')) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_ITEM_QUANTITY
    ) {
      return res.status(400).json({ status: 'error', message: 'Invalid cart item.' });
    }

    const [variantRow] = await db
      .select({ v: productVariants, p: products })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(
        and(
          eq(productVariants.id, variantId),
          eq(productVariants.isActive, true),
          eq(products.isActive, true)
        )
      )
      .limit(1);

    if (!variantRow) {
      return res.status(404).json({ status: 'error', message: 'Variant not found.' });
    }
    if (variantRow.v.stockQty - variantRow.v.reservedQty < quantity) {
      return res.status(409).json({ status: 'error', message: 'Insufficient availability.' });
    }

    const { cart, token } = await resolveCart(req, true);
    const price = variantRow.v.priceOverrideMinor ?? variantRow.p.priceMinor;

    await db
      .insert(cartItems)
      .values({
        cartId: cart.id,
        productId: variantRow.p.id,
        variantId,
        quantity,
        unitPriceMinor: price,
        measurements: measurements || null,
      })
      .onConflictDoUpdate({
        target: [cartItems.cartId, cartItems.variantId],
        set: { quantity, unitPriceMinor: price, measurements: measurements || null },
      });

    if (token) {
      res.cookie('senatti_cart', token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
        path: '/api/v1',
        maxAge: CART_TTL_MS,
      });
    }

    return res.status(201).json({
      status: 'success',
      data: { cart: await formatCartDetails(cart), cartToken: token || undefined },
    });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const quantity = req.body?.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
      return res.status(400).json({ status: 'error', message: 'Invalid quantity.' });
    }

    const { cart } = await resolveCart(req, false);
    if (!cart) {
      return res.status(404).json({ status: 'error', message: 'Cart not found.' });
    }

    const [item] = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, req.params.itemId), eq(cartItems.cartId, cart.id)))
      .limit(1);
    if (!item) {
      return res.status(404).json({ status: 'error', message: 'Cart item not found.' });
    }

    const [variant] = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, item.variantId))
      .limit(1);
    if (!variant || variant.stockQty - variant.reservedQty < quantity) {
      return res.status(409).json({ status: 'error', message: 'Insufficient availability.' });
    }

    await db.update(cartItems).set({ quantity }).where(eq(cartItems.id, item.id));
    return res.json({ status: 'success', data: { cart: await formatCartDetails(cart) } });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const { cart } = await resolveCart(req, false);
    if (!cart) {
      return res.status(404).json({ status: 'error', message: 'Cart not found.' });
    }
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, req.params.itemId), eq(cartItems.cartId, cart.id)));
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

export async function merge(req, res, next) {
  try {
    if (!req.customer) {
      return res.status(401).json({ status: 'error', message: 'Authentication required.' });
    }
    const rawToken = getGuestCartToken(req);
    if (!rawToken) {
      return res.status(400).json({ status: 'error', message: 'x-cart-token is required.' });
    }

    const [guestCart] = await db
      .select()
      .from(carts)
      .where(
        and(
          eq(carts.guestTokenHash, hashToken(rawToken)),
          eq(carts.status, 'active'),
          gt(carts.expiresAt, new Date())
        )
      )
      .limit(1);

    if (!guestCart) {
      return res.status(404).json({ status: 'error', message: 'Guest cart not found.' });
    }

    const mergedCart = await db.transaction(async (tx) => {
      const [customerCart] = await tx
        .select()
        .from(carts)
        .where(
          and(
            eq(carts.customerId, req.customer.id),
            eq(carts.status, 'active'),
            gt(carts.expiresAt, new Date())
          )
        )
        .limit(1);

      if (!customerCart) {
        const [claimed] = await tx
          .update(carts)
          .set({ customerId: req.customer.id, guestTokenHash: null })
          .where(eq(carts.id, guestCart.id))
          .returning();
        return claimed;
      }

      const guestItems = await tx
        .select()
        .from(cartItems)
        .where(eq(cartItems.cartId, guestCart.id));
      const existingItems = await tx
        .select()
        .from(cartItems)
        .where(eq(cartItems.cartId, customerCart.id));
      const existingByVariant = new Map(existingItems.map((i) => [i.variantId, i]));

      for (const guestItem of guestItems) {
        const [variantRow] = await tx
          .select({ v: productVariants, p: products })
          .from(productVariants)
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(eq(productVariants.id, guestItem.variantId))
          .limit(1);

        if (!variantRow || !variantRow.v.isActive || !variantRow.p.isActive) {
          continue;
        }

        const availableStock = Math.max(0, variantRow.v.stockQty - variantRow.v.reservedQty);
        const existingItem = existingByVariant.get(guestItem.variantId);
        const mergedQuantity = computeMergedQuantity({
          existingQty: existingItem?.quantity || 0,
          guestQty: guestItem.quantity,
          availableStock,
        });

        if (mergedQuantity <= 0) {
          continue;
        }

        const currentPrice = variantRow.v.priceOverrideMinor ?? variantRow.p.priceMinor;
        await tx
          .insert(cartItems)
          .values({
            cartId: customerCart.id,
            productId: guestItem.productId,
            variantId: guestItem.variantId,
            quantity: mergedQuantity,
            unitPriceMinor: currentPrice,
            measurements: guestItem.measurements ?? existingItem?.measurements ?? null,
          })
          .onConflictDoUpdate({
            target: [cartItems.cartId, cartItems.variantId],
            set: {
              quantity: mergedQuantity,
              unitPriceMinor: currentPrice,
              measurements: guestItem.measurements ?? existingItem?.measurements ?? null,
            },
          });
      }

      await tx.update(carts).set({ status: 'abandoned' }).where(eq(carts.id, guestCart.id));
      return customerCart;
    });

    return res.json({ status: 'success', data: { cart: await formatCartDetails(mergedCart) } });
  } catch (err) {
    return next(err);
  }
}

export async function clear(req, res, next) {
  try {
    const { cart } = await resolveCart(req, false);
    if (cart) {
      await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    }
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}
