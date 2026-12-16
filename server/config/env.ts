import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config();

const envSchema = z
  .object({
    APP_NAME: z.string().min(1).default('Unduh Aset'),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    API_PREFIX: z.string().startsWith('/').default('/api/v1'),
    DATABASE_URL: z.string().url('DATABASE_URL must be a valid PostgreSQL connection URL'),
    DOWNLOAD_API_URL: z.string().url().default('https://api.indofootage-local.com'),
    DOWNLOAD_API_TOKEN: z.string().min(1).optional(),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
    JWT_EXPIRES_IN: z.string().default('7d'),
    COOKIE_NAME: z.string().min(1).default('auth_token'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    QRIS_GATEWAY_BASE_URL: z.string().url().default('https://app.apiqris.com/v1'),
    QRIS_GATEWAY_API_KEY: z.string().optional().default(''),
    QRIS_GATEWAY_WEBHOOK_SECRET: z.string().optional().default(''),
    QRIS_GATEWAY_PRIVATE_KEY: z.string().optional().default(''),
  })
  .superRefine((value, ctx) => {
    // Development/test can run with local defaults.
    if (value.NODE_ENV !== 'production') return;

    if (value.JWT_SECRET.length < 32 || /change-this|replace-with/i.test(value.JWT_SECRET)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'Production requires a unique JWT_SECRET of at least 32 characters.',
      });
    }

    if (value.TRUST_PROXY < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['TRUST_PROXY'],
        message:
          'Production behind nginx requires TRUST_PROXY >= 1 so the real client IP and HTTPS are detected.',
      });
    }

    const origins = value.CORS_ORIGIN.split(',').map((origin) => origin.trim());
    if (origins.some((origin) => /localhost|127\.0\.0\.1/.test(origin))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGIN'],
        message: 'Production CORS_ORIGIN must not contain localhost or 127.0.0.1.',
      });
    }

    if (
      value.QRIS_GATEWAY_API_KEY &&
      !value.QRIS_GATEWAY_WEBHOOK_SECRET &&
      !value.QRIS_GATEWAY_PRIVATE_KEY
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['QRIS_GATEWAY_WEBHOOK_SECRET'],
        message:
          'QRIS_GATEWAY_WEBHOOK_SECRET is required when QRIS_GATEWAY_API_KEY is set, otherwise webhooks can never be verified.',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
