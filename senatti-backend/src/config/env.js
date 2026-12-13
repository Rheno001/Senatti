import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z
    .string()
    .default('5000')
    .transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().optional().default(''),
  RESEND_API_KEY: z.string().optional().default(''),
  RESEND_FROM_EMAIL: z.string().optional().default(''),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  ADMIN_URL: z.string().default('http://localhost:5174'),
  ADMIN_AUTH_SECRET: z.string().optional().default(''),
  BACKEND_URL: z.string().optional().default(''),
  UNSUBSCRIBE_SECRET: z.string().optional().default(''),
  VOUCHER_CODE_SECRET: z.string().optional().default(''),
  CUSTOMER_AUTH_SECRET: z.string().optional().default(''),
  PAYSTACK_SECRET_KEY: z.string().optional().default(''),
  PAYSTACK_CALLBACK_URL: z.string().url().optional().or(z.literal('')).default(''),
  RESEND_WEBHOOK_SECRET: z.string().optional().default(''),
  RESEND_RATE_LIMIT_MS: z
    .string()
    .default('600')
    .transform((val) => {
      const parsed = parseInt(val, 10);
      return Number.isFinite(parsed) && parsed >= 100 ? parsed : 600;
    }),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.format());
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;
export default env;
