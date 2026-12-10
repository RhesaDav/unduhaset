import { randomBytes } from 'node:crypto';
import { Prisma, type Notification } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { createNotificationInTx } from '@server/modules/notifications/notifications.service';
import { AppError } from '@server/utils/AppError';
import type { ReferralProgramSettingInput } from './referrals.schema';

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
    select: { id: true, referralCode: true, role: { select: { name: true } } },
  });
  if (!user) throw new AppError('User not found.', 404);

  if (!user.referralCode) {
    const referralCode = `AK-${randomBytes(6).toString('hex').toUpperCase()}`;
    user = await prisma.user.update({
      where: { id: userId },
      data: { referralCode },
      select: { id: true, referralCode: true, role: { select: { name: true } } },
    });
  }

  const [referralCount, referralRewards, welcomeReward, commissions, setting, userCredits] =
    await Promise.all([
      prisma.user.count({ where: { referredByUserId: userId } }),
      prisma.referralReward.aggregate({
        where: { referrerUserId: userId },
        _sum: { referrerCredits: true },
        _count: true,
      }),
      prisma.referralReward.findUnique({
        where: { referredUserId: userId },
        select: { bonusCredits: true },
      }),
      prisma.partnerCommission.aggregate({
        where: { partnerUserId: userId },
      _sum: { commissionCredits: true, commissionRupiah: true },
        _count: true,
      }),
      getReferralProgramSetting(),
      prisma.user.findUnique({
        where: { id: userId },
        select: { partnerCommissionRemainderRupiah: true },
      }),
    ]);

  return {
    referralCode: user.referralCode!,
    referralCount,
    convertedReferralCount: referralRewards._count,
    referralCreditsEarned: referralRewards._sum.referrerCredits ?? 0,
    welcomeCreditsEarned: welcomeReward?.bonusCredits ?? 0,
    partnerCommissionCount: commissions._count,
    partnerCommissionCredits: commissions._sum.commissionCredits ?? 0,
    partnerCommissionAccruedRupiah: commissions._sum.commissionRupiah ?? 0,
    partnerCommissionPendingRupiah: userCredits?.partnerCommissionRemainderRupiah ?? 0,
    isPartner: user.role.name === 'merchant',
    program: {
      isActive: setting.isActive,
      newMemberBonusCredits: setting.newMemberBonusCredits,
      memberReferrerBonusCredits: setting.memberReferrerBonusCredits,
      minimumTopupRupiah: setting.minimumTopupRupiah,
      merchantCommissionPct: setting.merchantCommissionPct,
      merchantAttributionDays: setting.merchantAttributionDays,
    },
  };
}

async function addCredit(
  tx: Prisma.TransactionClient,
  userId: string,
  downloadOrderId: string,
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
    data: { userId, downloadOrderId, type, amount, balanceAfter: wallet.balance, note },
  });
}

async function hasQualifiedTopup(
  tx: Prisma.TransactionClient,
  userId: string,
  minimumRupiah: number,
) {
  if (minimumRupiah <= 0) return true;
  const topups = await tx.topupTransaction.aggregate({
    where: { userId, status: 'PAID' },
    _sum: { totalAmount: true },
  });
  return (topups._sum.totalAmount ?? 0) >= minimumRupiah;
}

export async function evaluateReferralActivation(
  tx: Prisma.TransactionClient,
  userId: string,
  outbox?: Notification[],
) {
  const [setting, referredUser] = await Promise.all([
    tx.referralProgramSetting.findUnique({ where: { id: 'default' } }),
    tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        referralType: true,
        referredBy: { select: { id: true, isActive: true } },
      },
    }),
  ]);
  if (!setting?.isActive || !referredUser?.referredBy) return;
  if (!(await hasQualifiedTopup(tx, userId, setting.minimumTopupRupiah))) return;

  const existingReward = await tx.referralReward.findUnique({ where: { referredUserId: userId } });
  if (existingReward) return;

  const activationOrder = await tx.downloadOrder.findFirst({
    where: { userId, status: 'ready', isDuplicated: false },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true },
  });
  if (!activationOrder) return;

  const referrerBonus =
    referredUser.referralType === 'MEMBER' && referredUser.referredBy.isActive
      ? setting.memberReferrerBonusCredits
      : 0;
  const created = await tx.referralReward.createMany({
    skipDuplicates: true,
    data: [
      {
        referredUserId: userId,
        referrerUserId: referredUser.referredBy.id,
        downloadOrderId: activationOrder.id,
        bonusCredits: setting.newMemberBonusCredits,
        referrerCredits: referrerBonus,
      },
    ],
  });
  if (created.count === 0) return;
  await addCredit(
    tx,
    userId,
    activationOrder.id,
    setting.newMemberBonusCredits,
    'referral_welcome',
    'Bonus member baru setelah top up dan unduhan pertama berhasil.',
  );
  await addCredit(
    tx,
    referredUser.referredBy.id,
    activationOrder.id,
    referrerBonus,
    'referral_bonus',
    `Bonus referral untuk ${userId}.`,
  );

  if (outbox) {
    if (setting.newMemberBonusCredits > 0) {
      outbox.push(
        await createNotificationInTx(tx, {
          userId,
          type: 'referral.welcome',
          title: 'Bonus member baru',
          body: `Selamat! ${setting.newMemberBonusCredits} kredit bonus telah masuk ke dompet Anda.`,
          data: { credits: setting.newMemberBonusCredits },
        }),
      );
    }
    if (referrerBonus > 0) {
      outbox.push(
        await createNotificationInTx(tx, {
          userId: referredUser.referredBy.id,
          type: 'referral.bonus',
          title: 'Bonus referral',
          body: `${referrerBonus} kredit bonus dari referral Anda telah masuk.`,
          data: { credits: referrerBonus },
        }),
      );
    }
  }
}

function isWithinMerchantAttribution(createdAt: Date, memberCreatedAt: Date, days: number) {
  if (days === 0) return true;
  return createdAt.getTime() <= memberCreatedAt.getTime() + days * 24 * 60 * 60 * 1000;
}

export async function rewardCompletedOrder(
  tx: Prisma.TransactionClient,
  downloadOrderId: string,
  outbox?: Notification[],
) {
  const order = await tx.downloadOrder.findUnique({
    where: { id: downloadOrderId },
    include: {
      user: {
        select: {
          id: true,
          createdAt: true,
          referralType: true,
          referredBy: {
            select: { id: true, isActive: true, role: { select: { name: true } } },
          },
        },
      },
    },
  });
  if (!order || order.status !== 'ready' || order.isDuplicated || !order.user.referredBy) return;

  const setting = await tx.referralProgramSetting.findUnique({ where: { id: 'default' } });
  if (!setting?.isActive) return;
  await evaluateReferralActivation(tx, order.userId, outbox);

  const referrer = order.user.referredBy;
  if (
    order.user.referralType !== 'MERCHANT' ||
    referrer.role.name !== 'merchant' ||
    !referrer.isActive ||
    setting.merchantCommissionPct <= 0 ||
    !isWithinMerchantAttribution(
      order.createdAt,
      order.user.createdAt,
      setting.merchantAttributionDays,
    ) ||
    !(await hasQualifiedTopup(tx, order.userId, setting.minimumTopupRupiah))
  ) {
    return;
  }

  const existingCommission = await tx.partnerCommission.findUnique({
    where: { downloadOrderId: order.id },
  });
  if (existingCommission) return;

  const orderRupiah = order.priceRupiah ?? order.priceCredits * (order.rupiahPerCredit ?? 100);
  const commissionRupiah = Math.floor((orderRupiah * setting.merchantCommissionPct) / 100);
  if (commissionRupiah <= 0) return;

  await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "users" WHERE "id" = ${referrer.id} FOR UPDATE`);
  const lockedReferrer = await tx.user.findUniqueOrThrow({
    where: { id: referrer.id },
    select: { partnerCommissionRemainderRupiah: true },
  });
  const creditSetting = await tx.creditSetting.findUnique({ where: { id: 'default' } });
  const rupiahPerCredit = Math.max(
    1,
    creditSetting?.rupiahPerCredit ?? order.rupiahPerCredit ?? 100,
  );
  const accumulatedRupiah = lockedReferrer.partnerCommissionRemainderRupiah + commissionRupiah;
  const commissionCredits = Math.floor(accumulatedRupiah / rupiahPerCredit);

  await tx.partnerCommission.create({
    data: {
      partnerUserId: referrer.id,
      downloadOrderId: order.id,
      commissionCredits,
      commissionRupiah,
      commissionPct: setting.merchantCommissionPct,
    },
  });
  await tx.user.update({
    where: { id: referrer.id },
    data: { partnerCommissionRemainderRupiah: accumulatedRupiah % rupiahPerCredit },
  });
  if (commissionCredits > 0) {
    const wallet = await tx.wallet.upsert({
      where: { userId: referrer.id },
      update: { balance: { increment: commissionCredits } },
      create: { userId: referrer.id, balance: commissionCredits },
    });
    await tx.walletTransaction.create({
      data: {
        userId: referrer.id,
        downloadOrderId: order.id,
        type: 'partner_commission',
        amount: commissionCredits,
        balanceAfter: wallet.balance,
        note: `Komisi merchant ${setting.merchantCommissionPct}% dari unduhan ${order.title}.`,
      },
    });
    if (outbox) {
      outbox.push(
        await createNotificationInTx(tx, {
          userId: referrer.id,
          type: 'referral.commission',
          title: 'Komisi merchant',
          body: `${commissionCredits} kredit komisi dari unduhan "${order.title}" telah masuk.`,
          data: { credits: commissionCredits, orderId: order.id },
        }),
      );
    }
  }
}
