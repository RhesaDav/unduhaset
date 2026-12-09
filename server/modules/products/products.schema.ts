import { z } from 'zod';

export const productIdSchema = z.object({ id: z.string().min(1) });

export const productQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional().default(''),
  categoryId: z.string().trim().optional(),
  status: z.enum(['all', 'active', 'archived']).optional().default('all'),
  sortBy: z.enum(['name', 'priceCredits', 'createdAt']).optional().default('name'),
  sortDir: z.enum(['asc', 'desc']).optional().default('asc'),
});

export const productSchema = z.object({
  name: z.string().trim().min(1).max(120),
  providerId: z.string().trim().min(1).max(100),
  categoryId: z.string().trim().min(1).nullable().optional(),
  priceCredits: z.coerce.number().int().min(1).max(1_000_000),
  isActive: z.boolean().default(true),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const categoryIdSchema = z.object({ id: z.string().min(1) });

export type ProductQueryInput = z.infer<typeof productQuerySchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
