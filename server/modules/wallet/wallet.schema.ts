import { z } from 'zod';

export const walletUserIdSchema = z.object({ userId: z.string().min(1) });

export const walletAdjustmentSchema = z.object({
  amount: z.coerce.number().int().min(1).max(10_000_000),
  note: z.string().trim().min(3).max(200),
});

export const createTopupSchema = z.object({
  amount: z.coerce
    .number()
    .int('Nominal top up harus bilangan bulat')
    .min(10_000, 'Minimal top up Rp 10.000')
    .max(10_000_000, 'Maksimal top up Rp 10.000.000'),
  promoCode: z.string().trim().min(1).max(40).optional(),
});

export const topupIdParamSchema = z.object({
  id: z.string().min(1, 'ID transaksi wajib diisi'),
});

export const adminTopupQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional().default(''),
  status: z.enum(['PENDING', 'PAID', 'EXPIRED', 'CANCELLED']).optional(),
  sortBy: z.enum(['createdAt', 'totalAmount', 'credits']).optional().default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const adminWalletQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional().default(''),
  sortBy: z.enum(['name', 'email', 'balance']).optional().default('name'),
  sortDir: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type AdminTopupQueryInput = z.infer<typeof adminTopupQuerySchema>;
export type AdminWalletQueryInput = z.infer<typeof adminWalletQuerySchema>;
