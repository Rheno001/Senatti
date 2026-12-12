import { z } from 'zod';
import { normalizeEmail } from '../utils/emailValidator.js';
import {
  getVoucherDetails,
  issueVoucher,
  listVouchers,
  lookupVoucherByCode,
  redeemVoucher,
  revokeVoucher,
} from '../services/voucher.service.js';
import { assertVoucherCodeSecret } from '../utils/voucherCode.js';

const idempotencyKeySchema = z.string().trim().min(8).max(120);
const voucherIdSchema = z.string().uuid('Invalid voucher ID.');
const amountSchema = z.coerce
  .number()
  .int('Amount must be in whole minor currency units.')
  .min(1, 'Amount must be greater than zero.')
  .max(100_000_000, 'Amount is too large.');

const createVoucherSchema = z.object({
  amountMinor: amountSchema,
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'Use a three-letter currency code.'),
  recipientEmail: z.string().trim().email('Enter a valid recipient email.').optional(),
  note: z.string().trim().max(500, 'Note must be 500 characters or fewer.').optional(),
  expiresAt: z.coerce.date().optional(),
  idempotencyKey: idempotencyKeySchema,
});

const redeemVoucherSchema = z.object({
  code: z.string().trim().min(1, 'Voucher code is required.').max(64),
  amountMinor: amountSchema,
  externalReference: z.string().trim().min(1).max(120),
  note: z.string().trim().max(500, 'Note must be 500 characters or fewer.').optional(),
  idempotencyKey: idempotencyKeySchema,
});

const lookupVoucherSchema = z.object({
  code: z.string().trim().min(1, 'Voucher code is required.').max(64),
});

const revokeVoucherSchema = z.object({
  reason: z.string().trim().min(3, 'Provide a revocation reason.').max(500),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['active', 'redeemed', 'revoked', 'expired']).optional(),
  search: z.string().trim().max(254).optional(),
});

function issues(issuesList) {
  return issuesList.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

function invalid(res, message, result) {
  return res.status(400).json({ status: 'error', message, errors: issues(result.error.issues) });
}

function assertConfigured() {
  assertVoucherCodeSecret();
}

export async function createVoucher(req, res, next) {
  try {
    assertConfigured();
    const parsed = createVoucherSchema.safeParse(req.body ?? {});
    if (!parsed.success) return invalid(res, 'Invalid voucher details.', parsed);
    if (parsed.data.expiresAt && parsed.data.expiresAt <= new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid voucher details.',
        errors: [{ field: 'expiresAt', message: 'Expiry must be in the future.' }],
      });
    }

    const result = await issueVoucher({
      adminId: req.admin.id,
      amountMinor: parsed.data.amountMinor,
      currency: parsed.data.currency,
      recipientEmail: parsed.data.recipientEmail
        ? normalizeEmail(parsed.data.recipientEmail)
        : null,
      note: parsed.data.note || null,
      expiresAt: parsed.data.expiresAt || null,
      idempotencyKey: parsed.data.idempotencyKey,
    });

    return res.status(result.duplicate ? 200 : 201).json({
      status: 'success',
      duplicate: result.duplicate,
      message: result.duplicate
        ? 'This voucher issuance was already processed. The plaintext code cannot be shown again.'
        : 'Voucher created. Store its code securely; it will not be returned again.',
      data: { voucher: result.voucher, ...(result.code ? { code: result.code } : {}) },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getVouchers(req, res, next) {
  try {
    assertConfigured();
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) return invalid(res, 'Invalid voucher query.', parsed);
    const result = await listVouchers(parsed.data);
    return res.status(200).json({ status: 'success', data: result.vouchers, pagination: result.pagination });
  } catch (error) {
    return next(error);
  }
}

export async function getVoucher(req, res, next) {
  try {
    assertConfigured();
    const parsed = voucherIdSchema.safeParse(req.params.id);
    if (!parsed.success) return res.status(400).json({ status: 'error', message: 'Invalid voucher ID.' });
    const details = await getVoucherDetails(parsed.data);
    if (!details) return res.status(404).json({ status: 'error', message: 'Voucher not found.' });
    return res.status(200).json({ status: 'success', data: details });
  } catch (error) {
    return next(error);
  }
}

export async function lookupVoucher(req, res, next) {
  try {
    assertConfigured();
    const parsed = lookupVoucherSchema.safeParse(req.body ?? {});
    if (!parsed.success) return invalid(res, 'Invalid voucher lookup.', parsed);
    const voucher = await lookupVoucherByCode(parsed.data.code);
    // Do not distinguish an absent voucher from a malformed/invalid code to callers.
    if (!voucher) return res.status(404).json({ status: 'error', message: 'Voucher not found.' });
    return res.status(200).json({ status: 'success', data: { voucher } });
  } catch (error) {
    return next(error);
  }
}

export async function redeemExistingVoucher(req, res, next) {
  try {
    assertConfigured();
    const id = voucherIdSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ status: 'error', message: 'Invalid voucher ID.' });
    const parsed = redeemVoucherSchema.safeParse(req.body ?? {});
    if (!parsed.success) return invalid(res, 'Invalid voucher redemption.', parsed);

    const result = await redeemVoucher({
      voucherId: id.data,
      ...parsed.data,
      note: parsed.data.note || null,
      adminId: req.admin.id,
    });
    return res.status(result.duplicate ? 200 : 201).json({
      status: 'success',
      duplicate: result.duplicate,
      message: result.duplicate ? 'This redemption was already processed.' : 'Voucher redeemed successfully.',
      data: { voucher: result.voucher, ledgerEntry: result.ledgerEntry },
    });
  } catch (error) {
    return next(error);
  }
}

export async function revokeExistingVoucher(req, res, next) {
  try {
    assertConfigured();
    const id = voucherIdSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ status: 'error', message: 'Invalid voucher ID.' });
    const parsed = revokeVoucherSchema.safeParse(req.body ?? {});
    if (!parsed.success) return invalid(res, 'Invalid voucher revocation.', parsed);
    const voucher = await revokeVoucher({ voucherId: id.data, adminId: req.admin.id, reason: parsed.data.reason });
    return res.status(200).json({ status: 'success', message: 'Voucher revoked.', data: { voucher } });
  } catch (error) {
    return next(error);
  }
}
