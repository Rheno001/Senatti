import { z } from 'zod';

/**
 * Normalizes an email address by trimming whitespace and converting to lowercase.
 */
export function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

/**
 * Zod schema for validating and normalizing waitlist email addresses.
 */
export const emailSchema = z
  .string({ required_error: 'Email is required', invalid_type_error: 'Email must be a string' })
  .trim()
  .min(1, 'Email is required')
  .max(254, 'Email address is too long')
  .toLowerCase()
  .email('Please provide a valid email address');

/**
 * Zod schema for validating person names (firstName / lastName).
 */
export function createNameSchema(label) {
  return z
    .string({
      required_error: `${label} is required`,
      invalid_type_error: `${label} must be a string`,
    })
    .trim()
    .min(1, `${label} is required`)
    .max(80, `${label} must be 80 characters or fewer`);
}

/**
 * Zod schema for POST /api/v1/waitlist request body.
 */
export const waitlistRegistrationSchema = z.object({
  firstName: createNameSchema('First name'),
  lastName: createNameSchema('Last name'),
  email: emailSchema,
  source: z
    .string({ invalid_type_error: 'Source must be a string' })
    .trim()
    .min(1, 'Source cannot be empty')
    .max(100, 'Source must be 100 characters or fewer')
    .optional()
    .default('website'),
  marketingConsent: z
    .boolean({ invalid_type_error: 'marketingConsent must be a boolean' })
    .optional()
    .default(false),
});

/**
 * Zod schema for GET /api/v1/admin/waitlist query parameters.
 */
export const adminWaitlistQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(254).optional(),
  status: z.enum(['pending', 'confirmed', 'unsubscribed']).optional(),
  eligibleOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
});
