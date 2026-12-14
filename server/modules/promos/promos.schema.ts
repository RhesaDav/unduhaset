import { z } from 'zod';

export const promoTypeSchema = z.enum([
  'BONUS_CREDITS',
  'PERCENT',
  'FIRST_TOPUP_BONUS',
  'PRODUCT_FREE',
  'PRODUCT_PERCENT',
]);

export const promoCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Kode promo minimal 3 karakter')
    .max(40)
    .transform((value) => value.toUpperCase()),
  description: z.string().trim().max(200).nullish(),
  type: promoTypeSchema,
  value: z.coerce.number().int().min(1).max(1_000_000),
  productId: z.string().trim().min(1).max(64).nullish(),
  maxUses: z.coerce.number().int().min(1).max(10_000_000).nullish(),
  maxUsesPerUser: z.coerce.number().int().min(1).max(100).default(1),
  startsAt: z.coerce.date().nullish(),
  expiresAt: z.coerce.date().nullish(),
  isActive: z.boolean().optional(),
});

export const promoUpdateSchema = promoCodeSchema.partial();

export const promoIdParamSchema = z.object({ id: z.string().min(1) });

export const validatePromoSchema = z.object({
  code: z.string().trim().min(1).max(40),
  amount: z.coerce.number().int().min(0).optional(),
});

export const claimDownloadPromoSchema = z.object({
  code: z.string().trim().min(1, 'Masukkan kode promo').max(40),
});

export type PromoCodeInput = z.infer<typeof promoCodeSchema>;
export type PromoUpdateInput = z.infer<typeof promoUpdateSchema>;
