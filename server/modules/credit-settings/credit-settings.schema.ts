import { z } from 'zod';

export const creditSettingSchema = z.object({
  rupiahPerCredit: z.coerce.number().int().min(1).max(100_000_000),
});

export type CreditSettingInput = z.infer<typeof creditSettingSchema>;
