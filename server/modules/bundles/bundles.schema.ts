import { z } from 'zod';

export const bundleItemSchema = z.object({
  productId: z.string().trim().min(1),
  quota: z.coerce.number().int().min(1).max(10_000),
});

export const bundleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).nullish(),
  priceCredits: z.coerce.number().int().min(1).max(1_000_000),
  validDays: z.coerce.number().int().min(1).max(3650).nullish(),
  isActive: z.boolean().default(true),
  items: z.array(bundleItemSchema).min(1, 'Minimal 1 produk dalam paket'),
});

export const purchaseBundleSchema = z.object({
  paymentMethod: z.enum(['WALLET', 'QRIS']),
});

export type BundleInput = z.infer<typeof bundleSchema>;
export type PurchaseBundleInput = z.infer<typeof purchaseBundleSchema>;
