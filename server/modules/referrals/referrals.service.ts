import { randomBytes } from 'node:crypto';
import { Prisma, type Notification } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { createNotificationInTx } from '@server/modules/notifications/notifications.service';
import { AppError } from '@server/utils/AppError';
import type { ReferralProgramSettingInput } from './referrals.schema';

export function computeFirstTopupBonusCredits(
  amountRupiah: number,
  pct: number,
  rupiahPerCredit: number,
): number {
  if (amountRupiah <= 0 || pct <= 0 || rupiahPerCredit <= 0) return 0;
  return Math.floor((amountRupiah * pct) / 100 / rupiahPerCredit);
}

export function computeReferrerTopupBonus(
  amountRupiah: number,
  pct: number,
  rupiahPerCredit: number,
  existingRemainderRupiah: number,
): { bonusRupiah: number; bonusCredits: number; newRemainderRupiah: number } {
  if (amountRupiah <= 0 || pct <= 0 || rupiahPerCredit <= 0) {
    return { bonusRupiah: 0, bonusCredits: 0, newRemainderRupiah: existingRemainderRupiah };
  }
  const bonusRupiah = Math.floor((amountRupiah * pct) / 100);
  const totalRupiah = bonusRupiah + Math.max(0, existingRemainderRupiah);
  const bonusCredits = Math.floor(totalRupiah / rupiahPerCredit);
  const newRemainderRupiah = totalRupiah % rupiahPerCredit;
  return { bonusRupiah, bonusCredits, newRemainderRupiah };
}

export async function getReferralProgramSetting() {
  return prisma.referralProgramSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  });
}

export function saveReferralProgramSetting(input: ReferralProgramSettingInput) {
  return prisma.referralProgramSetting.upsert({
    where: { id: 'default' },
    update: input,
    create: { id: 'default', ...input },
  });
}

export async function getMyReferralSummary(userId: string) {
  let user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      referralCode: true,
      referralBonusRemainderRupiah: true,
    },
  });
  if (!user) throw new AppError('User not found.', 404);

  if (!user.referralCode) {
    const referralCode = `AK-${randomBytes(6).toString('hex').toUpperCase()}`;
    user = await prisma.user.update({
      where: { id: userId },
      data: { referralCode },
      select: {
        id: true,
        referralCode: true,
        referralBonusRemainderRupiah: true,
      },
    });
  }

  const [referralCount, qualifiedReferralCount, referrerRewards, firstTopupRewards, setting] =
    await Promise.all([
      prisma.user.count({ where: { referredByUserId: userId } }),
      prisma.user.count({
        where: { referredByUserId: userId, referralQualifiedAt: { not: null } },
      }),
      prisma.referralTopupReward.aggregate({
        where: { referrerUserId: userId, rewardType: 'REFERRER_TOPUP_BONUS' },
        _sum: { bonusCredits: true },
        _count: true,
      }),
      prisma.referralTopupReward.aggregate({
        where: { referredUserId: userId, rewardType: 'FIRST_TOPUP_BONUS' },
        _sum: { bonusCredits: true },
      }),
      getReferralProgramSetting(),
    ]);

  return {
    referralCode: user.referralCode!,
    referralCount,
    qualifiedReferralCount,
    referrerBonusCount: referrerRewards._count,
    referrerBonusCreditsEarned: referrerRewards._sum.bonusCredits ?? 0,
    firstTopupBonusCreditsEarned: firstTopupRewards._sum.bonusCredits ?? 0,
    referralBonusRemainderRupiah: user.referralBonusRemainderRupiah,
    program: {
      isActive: setting.isActive,
      firstTopupBonusPct: setting.firstTopupBonusPct,
      minFirstTopupRupiah: setting.minFirstTopupRupiah,
      referrerTopupPct: setting.referrerTopupPct,
      referrerMonthlyCapCredits: setting.referrerMonthlyCapCredits,
    },
  };
}

async function addCreditInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
  type: string,
  note: string,
) {
  if (amount <= 0) return;
  const wallet = await tx.wallet.update({
    where: { userId },
    data: { balance: { increment: amount } },
  });
  await tx.walletTransaction.create({
    data: { userId, type, amount, balanceAfter: wallet.balance, note },
  });
}

export async function evaluateReferralTopupReward(
  tx: Prisma.TransactionClient,
  topupTransactionId: string,
  rupiahPerCredit: number,
  outbox?: Notification[],
) {
  if (rupiahPerCredit <= 0) return;

  const existing = await tx.referralTopupReward.findUnique({
    where: { topupTransactionId },
  });
  if (existing) return;

  const [setting, topup] = await Promise.all([
    tx.referralProgramSetting.findUnique({ where: { id: 'default' } }),
    tx.topupTransaction.findUnique({
      where: { id: topupTransactionId },
      select: { id: true, userId: true, amount: true, status: true, orderId: true },
    }),
  ]);

  if (!setting?.isActive || !topup || topup.status !== 'PAID') return;

  const user = await tx.user.findUnique({
    where: { id: topup.userId },
    select: {
      id: true,
      referredByUserId: true,
      referralQualifiedAt: true,
      referralDisqualifiedAt: true,
      referredBy: {
        select: { id: true, isActive: true, referralBonusRemainderRupiah: true },
      },
    },
  });

  if (!user?.referredByUserId || user.referredByUserId === user.id) return;
  if (user.referralDisqualifiedAt) return;

  if (!user.referralQualifiedAt) {
    const otherPaidCount = await tx.topupTransaction.count({
      where: { userId: user.id, status: 'PAID', id: { not: topup.id } },
    });
    if (otherPaidCount > 0) return;

    if (topup.amount < setting.minFirstTopupRupiah) {
      await tx.user.update({
        where: { id: user.id },
        data: { referralDisqualifiedAt: new Date() },
      });
      return;
    }

    await tx.user.update({
      where: { id: user.id },
      data: { referralQualifiedAt: new Date() },
    });

    const bonusCredits = computeFirstTopupBonusCredits(
      topup.amount,
      setting.firstTopupBonusPct,
      rupiahPerCredit,
    );
    const bonusRupiah = Math.floor((topup.amount * setting.firstTopupBonusPct) / 100);

    if (bonusCredits > 0) {
      await tx.referralTopupReward.create({
        data: {
          topupTransactionId: topup.id,
          referredUserId: user.id,
          referrerUserId: user.referredByUserId,
          rewardType: 'FIRST_TOPUP_BONUS',
          bonusCredits,
          bonusRupiah,
          percentage: setting.firstTopupBonusPct,
        },
      });
      await addCreditInTx(
        tx,
        user.id,
        bonusCredits,
        'referral_first_topup_bonus',
        `Bonus referral top up pertama ${setting.firstTopupBonusPct}% (${topup.orderId})`,
      );
      if (outbox) {
        outbox.push(
          await createNotificationInTx(tx, {
            userId: user.id,
            type: 'referral_reward',
            title: 'Bonus Referral Top Up Pertama',
            body: `Selamat! Anda mendapat ${bonusCredits} kredit bonus (${setting.firstTopupBonusPct}%) dari top up pertama.`,
          }),
        );
      }
    }
    return;
  }

  // B is already qualified: 2nd+ topup grants 10% to active referrer A
  if (!user.referredBy?.isActive || setting.referrerTopupPct <= 0) return;

  const { bonusRupiah, bonusCredits: rawBonusCredits, newRemainderRupiah } =
    computeReferrerTopupBonus(
      topup.amount,
      setting.referrerTopupPct,
      rupiahPerCredit,
      user.referredBy.referralBonusRemainderRupiah,
    );

  let bonusCredits = rawBonusCredits;
  if (setting.referrerMonthlyCapCredits != null && bonusCredits > 0) {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    const monthlyAgg = await tx.referralTopupReward.aggregate({
      where: {
        referrerUserId: user.referredBy.id,
        rewardType: 'REFERRER_TOPUP_BONUS',
        createdAt: { gte: startOfMonth },
      },
      _sum: { bonusCredits: true },
    });
    const usedThisMonth = monthlyAgg._sum.bonusCredits ?? 0;
    const remainingCap = Math.max(0, setting.referrerMonthlyCapCredits - usedThisMonth);
    bonusCredits = Math.min(bonusCredits, remainingCap);
  }

  await tx.user.update({
    where: { id: user.referredBy.id },
    data: { referralBonusRemainderRupiah: newRemainderRupiah },
  });

  if (bonusCredits > 0) {
    await tx.referralTopupReward.create({
      data: {
        topupTransactionId: topup.id,
        referredUserId: user.id,
        referrerUserId: user.referredBy.id,
        rewardType: 'REFERRER_TOPUP_BONUS',
        bonusCredits,
        bonusRupiah,
        percentage: setting.referrerTopupPct,
      },
    });
    await addCreditInTx(
      tx,
      user.referredBy.id,
      bonusCredits,
      'referral_topup_bonus',
      `Bonus referral ${setting.referrerTopupPct}% dari top up member (${topup.orderId})`,
    );
    if (outbox) {
      outbox.push(
        await createNotificationInTx(tx, {
          userId: user.referredBy.id,
          type: 'referral_reward',
          title: 'Bonus Referral Top Up',
          body: `Anda mendapat ${bonusCredits} kredit bonus (${setting.referrerTopupPct}%) dari top up member yang Anda undang.`,
        }),
      );
    }
  }
}
