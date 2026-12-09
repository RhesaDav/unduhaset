import { z } from 'zod';

export const dailyRewardSettingSchema = z.object({
  isActive: z.boolean(),
  credits: z.coerce.number().int().min(0).max(1_000_000),
  streakCycleDays: z.coerce.number().int().min(1).max(365).default(7),
  streakBonusCredits: z.coerce.number().int().min(0).max(1_000_000),
});

export type DailyRewardSettingInput = z.infer<typeof dailyRewardSettingSchema>;
