import { Prisma } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { AppError } from '@server/utils/AppError';
import type { DailyRewardSettingInput } from './rewards.schema';

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayKey() {
  return toDateKey(new Date());
}

function shiftKey(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  return toDateKey(date);
}

export async function getDailyRewardSetting() {
  return prisma.dailyRewardSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  });
}

export function saveDailyRewardSetting(input: DailyRewardSettingInput) {
  return prisma.dailyRewardSetting.upsert({
    where: { id: 'default' },
    update: input,
    create: { id: 'default', ...input },
  });
}

export async function getDailyRewardStatus(userId: string) {
  const [setting, todayClaim, lastClaim] = await Promise.all([
    getDailyRewardSetting(),
    prisma.dailyClaim.findUnique({
      where: { userId_claimDate: { userId, claimDate: todayKey() } },
    }),
    prisma.dailyClaim.findFirst({
      where: { userId, claimDate: { lt: todayKey() } },
      orderBy: { claimDate: 'desc' },
      select: { claimDate: true, streak: true },
    }),
  ]);

  const yesterdayKey = shiftKey(todayKey(), -1);
  const activeStreak =
    lastClaim?.claimDate === yesterdayKey
      ? lastClaim.streak
      : todayClaim
        ? todayClaim.streak
        : 0;
  const nextStreak = todayClaim ? todayClaim.streak : activeStreak + 1;
  const streakBonus =
    setting.streakCycleDays > 0 && nextStreak % setting.streakCycleDays === 0
      ? setting.streakBonusCredits
      : 0;
  const rewardPreview = setting.credits + streakBonus;

  return {
    isActive: setting.isActive,
    credits: setting.credits,
    streakCycleDays: setting.streakCycleDays,
    streakBonusCredits: setting.streakBonusCredits,
    canClaim: setting.isActive && !todayClaim && rewardPreview > 0,
    todayClaim: todayClaim
      ? { streak: todayClaim.streak, credits: todayClaim.credits, claimedAt: todayClaim.createdAt }
      : null,
    streak: activeStreak,
    nextRewardCredits: rewardPreview,
  };
}

export async function claimDailyReward(userId: string) {
  const setting = await getDailyRewardSetting();
  if (!setting.isActive) {
    throw new AppError('Hadiah harian belum diaktifkan.', 409);
  }

  const today = todayKey();
  const existing = await prisma.dailyClaim.findUnique({
    where: { userId_claimDate: { userId, claimDate: today } },
  });
  if (existing) {
    throw new AppError('Hadiah hari ini sudah diklaim.', 409);
  }

  const yesterday = shiftKey(today, -1);
  const lastClaim = await prisma.dailyClaim.findFirst({
    where: { userId, claimDate: { lt: today } },
    orderBy: { claimDate: 'desc' },
    select: { claimDate: true, streak: true },
  });
  const streak = lastClaim?.claimDate === yesterday ? lastClaim.streak + 1 : 1;
  const bonus =
    setting.streakCycleDays > 0 && streak % setting.streakCycleDays === 0
      ? setting.streakBonusCredits
      : 0;
  const credits = setting.credits + bonus;

  try {
    return await prisma.$transaction(async (tx) => {
      const claim = await tx.dailyClaim.create({
        data: { userId, claimDate: today, streak, credits },
      });
      const wallet = await tx.wallet.upsert({
        where: { userId },
        update: { balance: { increment: credits } },
        create: { userId, balance: credits },
      });
      await tx.walletTransaction.create({
        data: {
          userId,
          type: 'daily_reward',
          amount: credits,
          balanceAfter: wallet.balance,
          note:
            bonus > 0
              ? `Hadiah harian hari ke-${streak} (termasuk bonus streak ${bonus} kredit).`
              : `Hadiah harian hari ke-${streak}.`,
        },
      });
      return { claim, streak, credits, bonus };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('Hadiah hari ini sudah diklaim.', 409);
    }
    throw error;
  }
}
