import { z } from 'zod';

export const referralProgramSettingSchema = z.object({
  isActive: z.boolean(),
  newMemberBonusCredits: z.coerce.number().int().min(0).max(1_000_000),
  memberReferrerBonusCredits: z.coerce.number().int().min(0).max(1_000_000),
  minimumTopupRupiah: z.coerce.number().int().min(0).max(10_000_000),
  merchantCommissionPct: z.coerce.number().int().min(0).max(100),
  merchantAttributionDays: z.coerce.number().int().min(0).max(3650),
});

export type ReferralProgramSettingInput = z.infer<typeof referralProgramSettingSchema>;
