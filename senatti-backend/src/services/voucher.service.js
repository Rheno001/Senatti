import {
  and,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  lte,
  or,
} from 'drizzle-orm';
import db from '../config/database.js';
import { voucherLedgerEntries, vouchers } from '../../database/schema/index.js';
import {
  generateVoucherCode,
  hashVoucherCode,
  normalizeVoucherCode,
  voucherCodeHashesMatch,
  voucherCodeLastFour,
} from '../utils/voucherCode.js';

function publicVoucher(voucher) {
  return {
    id: voucher.id,
    codeSuffix: voucher.codeLastFour,
    initialAmountMinor: voucher.initialAmountMinor,
    remainingAmountMinor: voucher.remainingAmountMinor,
    currency: voucher.currency,
    status: voucher.status,
    recipientEmail: voucher.recipientEmail,
    note: voucher.note,
    expiresAt: voucher.expiresAt,
    redeemedAt: voucher.redeemedAt,
    revokedAt: voucher.revokedAt,
    createdByAdminId: voucher.createdByAdminId,
    createdAt: voucher.createdAt,
    updatedAt: voucher.updatedAt,
  };
}

async function expireDueVouchers(executor = db) {
  await executor
    .update(vouchers)
    .set({ status: 'expired' })
    .where(
      and(
        eq(vouchers.status, 'active'),
        isNotNull(vouchers.expiresAt),
        lte(vouchers.expiresAt, new Date())
      )
    );
}

function voucherError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export async function issueVoucher({
  adminId,
  amountMinor,
  currency,
  recipientEmail = null,
  note = null,
  expiresAt = null,
  idempotencyKey,
}) {
  const existing = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.issuanceIdempotencyKey, idempotencyKey))
    .limit(1);

  if (existing.length > 0) {
    return { duplicate: true, voucher: publicVoucher(existing[0]), code: null };
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateVoucherCode();
    const normalizedCode = normalizeVoucherCode(code);
    const codeHash = hashVoucherCode(normalizedCode);

    try {
      const voucher = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(vouchers)
          .values({
            codeHash,
            codeLastFour: voucherCodeLastFour(normalizedCode),
            initialAmountMinor: amountMinor,
            remainingAmountMinor: amountMinor,
            currency,
            recipientEmail,
            note,
            expiresAt,
            issuanceIdempotencyKey: idempotencyKey,
            createdByAdminId: adminId,
          })
          .returning();

        await tx.insert(voucherLedgerEntries).values({
          voucherId: created.id,
          entryType: 'issuance',
          amountMinor,
          idempotencyKey: `issue:${idempotencyKey}`,
          note: 'Voucher issued.',
          createdByAdminId: adminId,
        });

        return created;
      });

      return { duplicate: false, voucher: publicVoucher(voucher), code };
    } catch (error) {
      if (error?.code !== '23505') throw error;

      const duplicate = await db
        .select()
        .from(vouchers)
        .where(eq(vouchers.issuanceIdempotencyKey, idempotencyKey))
        .limit(1);
      if (duplicate.length > 0) {
        return { duplicate: true, voucher: publicVoucher(duplicate[0]), code: null };
      }
      // A code-hash collision is extraordinarily unlikely; generate a fresh code.
    }
  }

  throw voucherError('Could not securely generate a voucher code. Please retry.', 503);
}

export async function listVouchers({ page = 1, limit = 20, status, search } = {}) {
  await expireDueVouchers();
  const filters = [];
  if (status) filters.push(eq(vouchers.status, status));
  if (search) {
    const pattern = `%${search}%`;
    filters.push(or(ilike(vouchers.recipientEmail, pattern), ilike(vouchers.codeLastFour, pattern)));
  }
  const where = filters.length === 0 ? undefined : and(...filters);
  const offset = (page - 1) * limit;

  const totalQuery = db.select({ total: count() }).from(vouchers);
  const rowsQuery = db.select().from(vouchers).orderBy(desc(vouchers.createdAt)).limit(limit).offset(offset);
  const [{ total }] = where ? await totalQuery.where(where) : await totalQuery;
  const rows = where ? await rowsQuery.where(where) : await rowsQuery;
  const totalCount = Number(total) || 0;
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);

  return {
    vouchers: rows.map(publicVoucher),
    pagination: {
      page,
      limit,
      total: totalCount,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

export async function getVoucherDetails(voucherId) {
  await expireDueVouchers();
  const rows = await db.select().from(vouchers).where(eq(vouchers.id, voucherId)).limit(1);
  if (rows.length === 0) return null;

  const entries = await db
    .select({
      id: voucherLedgerEntries.id,
      entryType: voucherLedgerEntries.entryType,
      amountMinor: voucherLedgerEntries.amountMinor,
      externalReference: voucherLedgerEntries.externalReference,
      note: voucherLedgerEntries.note,
      createdByAdminId: voucherLedgerEntries.createdByAdminId,
      createdAt: voucherLedgerEntries.createdAt,
    })
    .from(voucherLedgerEntries)
    .where(eq(voucherLedgerEntries.voucherId, voucherId))
    .orderBy(desc(voucherLedgerEntries.createdAt));

  return { voucher: publicVoucher(rows[0]), ledger: entries };
}

export async function lookupVoucherByCode(code) {
  const normalizedCode = normalizeVoucherCode(code);
  if (!normalizedCode) throw voucherError('Invalid voucher code.', 400);
  await expireDueVouchers();

  const rows = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.codeHash, hashVoucherCode(normalizedCode)))
    .limit(1);
  return rows.length === 0 ? null : publicVoucher(rows[0]);
}

export async function redeemVoucher({ voucherId, code, amountMinor, externalReference, note = null, idempotencyKey, adminId }) {
  const normalizedCode = normalizeVoucherCode(code);
  if (!normalizedCode) throw voucherError('Invalid voucher code.', 400);
  const codeHash = hashVoucherCode(normalizedCode);

  try {
    return await db.transaction(async (tx) => {
      const prior = await tx
        .select()
        .from(voucherLedgerEntries)
        .where(
          and(
            eq(voucherLedgerEntries.voucherId, voucherId),
            eq(voucherLedgerEntries.idempotencyKey, idempotencyKey)
          )
        )
        .limit(1);
      if (prior.length > 0) {
        const details = await getVoucherDetails(voucherId);
        return { duplicate: true, voucher: details?.voucher, ledgerEntry: prior[0] };
      }

      // This lock serializes balance changes for one voucher.
      const rows = await tx
        .select()
        .from(vouchers)
        .where(eq(vouchers.id, voucherId))
        .for('update');
      const voucher = rows[0];
      if (!voucher) throw voucherError('Voucher not found.', 404);
      if (!voucherCodeHashesMatch(voucher.codeHash, codeHash)) {
        throw voucherError('Voucher code does not match.', 404);
      }

      const now = new Date();
      if (voucher.status === 'active' && voucher.expiresAt && voucher.expiresAt <= now) {
        await tx.update(vouchers).set({ status: 'expired' }).where(eq(vouchers.id, voucher.id));
        throw voucherError('Voucher has expired.', 409);
      }
      if (voucher.status !== 'active') throw voucherError(`Voucher is ${voucher.status}.`, 409);
      if (amountMinor > voucher.remainingAmountMinor) {
        throw voucherError('Voucher balance is insufficient for this redemption.', 409);
      }

      const nextBalance = voucher.remainingAmountMinor - amountMinor;
      const [entry] = await tx
        .insert(voucherLedgerEntries)
        .values({
          voucherId,
          entryType: 'redemption',
          amountMinor: -amountMinor,
          externalReference,
          idempotencyKey,
          note,
          createdByAdminId: adminId,
        })
        .returning();
      const [updated] = await tx
        .update(vouchers)
        .set({
          remainingAmountMinor: nextBalance,
          status: nextBalance === 0 ? 'redeemed' : 'active',
          redeemedAt: nextBalance === 0 ? now : null,
        })
        .where(eq(vouchers.id, voucherId))
        .returning();

      return { duplicate: false, voucher: publicVoucher(updated), ledgerEntry: entry };
    });
  } catch (error) {
    if (error?.code !== '23505') throw error;
    const existing = await db
      .select()
      .from(voucherLedgerEntries)
      .where(
        and(
          eq(voucherLedgerEntries.voucherId, voucherId),
          eq(voucherLedgerEntries.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1);
    if (existing.length > 0) {
      const details = await getVoucherDetails(voucherId);
      return { duplicate: true, voucher: details?.voucher, ledgerEntry: existing[0] };
    }

    const conflictingReference = await db
      .select({ id: voucherLedgerEntries.id })
      .from(voucherLedgerEntries)
      .where(
        and(
          eq(voucherLedgerEntries.voucherId, voucherId),
          eq(voucherLedgerEntries.externalReference, externalReference)
        )
      )
      .limit(1);
    if (conflictingReference.length > 0) {
      throw voucherError('This external reference has already redeemed this voucher.', 409);
    }
    throw error;
  }
}

export async function revokeVoucher({ voucherId, adminId, reason }) {
  await expireDueVouchers();
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(vouchers)
      .where(eq(vouchers.id, voucherId))
      .for('update');
    const existing = rows[0];
    if (!existing) throw voucherError('Voucher not found.', 404);
    if (existing.status !== 'active') {
      throw voucherError(`Voucher is ${existing.status} and cannot be revoked.`, 409);
    }

    const now = new Date();
    const [updated] = await tx
      .update(vouchers)
      .set({ status: 'revoked', revokedAt: now })
      .where(eq(vouchers.id, voucherId))
      .returning();
    await tx.insert(voucherLedgerEntries).values({
      voucherId,
      entryType: 'revocation',
      amountMinor: 0,
      idempotencyKey: `revoke:${now.getTime()}:${adminId}`,
      note: reason,
      createdByAdminId: adminId,
    });
    return publicVoucher(updated);
  });
}

function assertVoucherEligibleForOrder(voucher, { currency, customerEmail, now = new Date() }) {
  if (!voucher) {
    throw voucherError('Voucher not found.', 404);
  }
  if (voucher.status === 'active' && voucher.expiresAt && voucher.expiresAt <= now) {
    throw voucherError('Voucher has expired.', 409);
  }
  if (voucher.status !== 'active') {
    throw voucherError(`Voucher is ${voucher.status}.`, 409);
  }
  if (voucher.currency !== currency) {
    throw voucherError(`Voucher currency (${voucher.currency}) does not match order currency (${currency}).`, 409);
  }
  if (
    voucher.recipientEmail &&
    customerEmail &&
    voucher.recipientEmail.trim().toLowerCase() !== customerEmail.trim().toLowerCase()
  ) {
    throw voucherError('This voucher is assigned to a different email address.', 403);
  }
  if (voucher.remainingAmountMinor <= 0) {
    throw voucherError('Voucher has no remaining balance.', 409);
  }
}

export async function previewVoucherForOrder({
  code,
  currency = 'NGN',
  orderAmountMinor,
  customerEmail = null,
}) {
  const normalizedCode = normalizeVoucherCode(code);
  if (!normalizedCode) throw voucherError('Invalid voucher code.', 400);

  await expireDueVouchers();
  const codeHash = hashVoucherCode(normalizedCode);
  const rows = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.codeHash, codeHash))
    .limit(1);

  const voucher = rows[0];
  assertVoucherEligibleForOrder(voucher, { currency, customerEmail });

  const discountMinor = Math.min(voucher.remainingAmountMinor, Math.max(0, orderAmountMinor));
  return {
    voucher: publicVoucher(voucher),
    discountMinor,
  };
}

export async function redeemVoucherForOrderInTx(
  tx,
  { code, currency = 'NGN', orderAmountMinor, customerId, customerEmail = null, orderId, orderNumber }
) {
  const normalizedCode = normalizeVoucherCode(code);
  if (!normalizedCode) throw voucherError('Invalid voucher code.', 400);
  const codeHash = hashVoucherCode(normalizedCode);

  const rows = await tx
    .select()
    .from(vouchers)
    .where(eq(vouchers.codeHash, codeHash))
    .for('update');
  const voucher = rows[0];
  const now = new Date();

  if (voucher && voucher.status === 'active' && voucher.expiresAt && voucher.expiresAt <= now) {
    await tx.update(vouchers).set({ status: 'expired' }).where(eq(vouchers.id, voucher.id));
  }

  assertVoucherEligibleForOrder(voucher, { currency, customerEmail, now });

  const discountMinor = Math.min(voucher.remainingAmountMinor, Math.max(0, orderAmountMinor));
  if (discountMinor <= 0) {
    throw voucherError('Voucher cannot be applied to a zero-amount order.', 409);
  }

  const nextBalance = voucher.remainingAmountMinor - discountMinor;
  const [updated] = await tx
    .update(vouchers)
    .set({
      remainingAmountMinor: nextBalance,
      status: nextBalance === 0 ? 'redeemed' : 'active',
      redeemedAt: nextBalance === 0 ? now : null,
    })
    .where(eq(vouchers.id, voucher.id))
    .returning();

  const [ledgerEntry] = await tx
    .insert(voucherLedgerEntries)
    .values({
      voucherId: voucher.id,
      entryType: 'redemption',
      amountMinor: -discountMinor,
      externalReference: orderNumber,
      idempotencyKey: `order:${orderId}`,
      note: `Applied to order ${orderNumber}`,
      customerId,
      guestEmail: customerId ? null : customerEmail,
      orderId,
    })
    .returning();

  return {
    voucher: publicVoucher(updated),
    discountMinor,
    ledgerEntry,
  };
}
