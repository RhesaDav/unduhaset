import { z } from 'zod';

export const fulfillmentSnapshotSchema = z.object({
  name: z.string(),
  validDays: z.number().int().positive().nullable(),
  items: z.array(z.object({ productId: z.string(), quota: z.number().int().positive() })).min(1),
});

export function fulfillmentSnapshot(bundle: {
  name: string;
  validDays: number | null;
  items: { productId: string; quota: number }[];
}) {
  return {
    name: bundle.name,
    validDays: bundle.validDays,
    items: bundle.items.map(({ productId, quota }) => ({ productId, quota })),
  };
}
