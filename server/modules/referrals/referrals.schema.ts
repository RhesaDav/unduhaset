import { z } from 'zod';

export const referralProgramSettingSchema = z.object({
  isActive: z.boolean(),
  firstTopupBonusPct: z.coerce.number().int().min(0).max(100),
  minFirstTopupRupiah: z.coerce.number().int().min(0).max(10_000_000),
  referrerTopupPct: z.coerce.number().int().min(0).max(100),
  referrerMonthlyCapCredits: z.coerce
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .nullable()
    .optional(),
});

export type ReferralProgramSettingInput = z.infer<typeof referralProgramSettingSchema>;
