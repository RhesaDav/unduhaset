import { z } from 'zod';

export const createQuoteSchema = z.object({
  url: z.string().trim().url().max(2048),
});

export const createOrderSchema = z.object({
  quoteId: z.string().min(1),
  quoteOptionId: z.string().min(1),
  idempotencyKey: z.string().uuid(),
});

export const downloadOrderIdSchema = z.object({ id: z.string().min(1) });

export const orderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional().default(''),
  status: z.enum(['submitting', 'processing', 'ready', 'failed', 'needs_review']).optional(),
  sortBy: z.enum(['createdAt', 'priceCredits']).optional().default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc'),
});

export type OrderQueryInput = z.infer<typeof orderQuerySchema>;
export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
