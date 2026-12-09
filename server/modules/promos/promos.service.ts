import { TopupStatus, type Prisma } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { AppError } from '@server/utils/AppError';
import type { PromoCodeInput, PromoUpdateInput } from './promos.schema';

const MIN_QRIS_AMOUNT = 10_000;

export async function listPromos() {
  return prisma.promoCode.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { redemptions: true } } },
  });
}

function assertPromoInputValid(input: { type: string; value: number; startsAt?: Date | null; expiresAt?: Date | null }) {
  if (input.type === 'PERCENT' && input.value > 100) {
    throw new AppError('Diskon persen maksimal 100.', 400);
  }
  if (input.startsAt && input.expiresAt && input.expiresAt.getTime() <= input.startsAt.getTime()) {
    throw new AppError('Tanggal berakhir harus setelah tanggal mulai.', 400);
  }
}

export async function createPromo(input: PromoCodeInput) {
  assertPromoInputValid(input);
  const existing = await prisma.promoCode.findUnique({ where: { code: input.code } });
  if (existing) throw new AppError('Kode promo sudah digunakan.', 409);
  return prisma.promoCode.create({ data: input });
}

export async function updatePromo(id: string, input: PromoUpdateInput) {
  const promo = await prisma.promoCode.findUnique({ where: { id } });
  if (!promo) throw new AppError('Kode promo tidak ditemukan.', 404);
  assertPromoInputValid({
    type: input.type ?? promo.type,
    value: input.value ?? promo.value,
    startsAt: input.startsAt !== undefined ? input.startsAt : promo.startsAt,
    expiresAt: input.expiresAt !== undefined ? input.expiresAt : promo.expiresAt,
  });
  if (input.code && input.code !== promo.code) {
    const existing = await prisma.promoCode.findUnique({ where: { code: input.code } });
    if (existing) throw new AppError('Kode promo sudah digunakan.', 409);
  }
  return prisma.promoCode.update({ where: { id }, data: input });
}

export async function deletePromo(id: string) {
  const redemptionCount = await prisma.promoRedemption.count({ where: { promoCodeId: id } });
  if (redemptionCount > 0) {
    throw new AppError('Kode promo sudah pernah dipakai. Nonaktifkan saja agar riwayat tetap tersimpan.', 409);
  }
  await prisma.promoCode.delete({ where: { id } });
}

function assertPromoCurrentlyUsable(promo: {
  isActive: boolean;
  startsAt: Date | null;
  expiresAt: Date | null;
}) {
  if (!promo.isActive) throw new AppError('Kode promo tidak aktif.', 400);
  const now = new Date();
  if (promo.startsAt && promo.startsAt.getTime() > now.getTime()) {
    throw new AppError('Kode promo belum berlaku.', 400);
  }
  if (promo.expiresAt && promo.expiresAt.getTime() <= now.getTime()) {
    throw new AppError('Kode promo sudah kedaluwarsa.', 400);
  }
}

export async function previewPromoForUser(userId: string, code: string, amount?: number) {
  const promo = await prisma.promoCode.findUnique({
    where: { code: code.trim().toUpperCase() },
  });
  if (!promo) throw new AppError('Kode promo tidak ditemukan.', 404);
  assertPromoCurrentlyUsable(promo);

  const userUses = await prisma.topupTransaction.count({
    where: {
      promoCodeId: promo.id,
      userId,
      status: { in: [TopupStatus.PENDING, TopupStatus.PAID] },
    },
  });
  if (userUses >= promo.maxUsesPerUser) {
    throw new AppError('Kode promo sudah dipakai akun ini.', 400);
  }
  if (promo.maxUses !== null) {
    const totalUses = await prisma.topupTransaction.count({
      where: {
        promoCodeId: promo.id,
        status: { in: [TopupStatus.PENDING, TopupStatus.PAID] },
      },
    });
    if (totalUses >= promo.maxUses) {
      throw new AppError('Kuota kode promo sudah habis.', 400);
    }
  }

  const discount =
    amount && promo.type === 'PERCENT'
      ? Math.floor((amount * promo.value) / 100)
      : promo.type === 'PERCENT'
        ? null
        : 0;

  return {
    code: promo.code,
    description: promo.description,
    type: promo.type,
    value: promo.value,
    discountAmount: discount,
    bonusCredits: promo.type === 'BONUS_CREDITS' ? promo.value : 0,
    maxUsesPerUser: promo.maxUsesPerUser,
    expiresAt: promo.expiresAt,
  };
}

export async function resolvePromoForTopup(userId: string, code: string, amount: number) {
  await previewPromoForUser(userId, code, amount);
  const promo = await prisma.promoCode.findUniqueOrThrow({
    where: { code: code.trim().toUpperCase() },
  });

  let discountAmount = 0;
  if (promo.type === 'PERCENT') {
    discountAmount = Math.floor((amount * promo.value) / 100);
    const chargeAmount = amount - discountAmount;
    if (chargeAmount < MIN_QRIS_AMOUNT) {
      throw new AppError(
        `Promo ini membuat nominal QRIS di bawah minimum Rp${MIN_QRIS_AMOUNT.toLocaleString('id-ID')}.`,
        400,
      );
    }
  }

  return {
    promoCodeId: promo.id,
    promoDiscount: discountAmount,
    promoBonusCredits: promo.type === 'BONUS_CREDITS' ? promo.value : 0,
    chargeAmount: amount - discountAmount,
  };
}

export async function applyPromoRedemption(
  tx: Prisma.TransactionClient,
  topup: {
    id: string;
    userId: string;
    promoCodeId: string | null;
    promoDiscount: number;
    promoBonusCredits: number;
  },
) {
  if (!topup.promoCodeId || (topup.promoDiscount === 0 && topup.promoBonusCredits === 0)) {
    return;
  }

  const promo = await tx.promoCode.findUnique({ where: { id: topup.promoCodeId } });
  if (!promo) return;

  const userUses = await tx.topupTransaction.count({
    where: {
      promoCodeId: promo.id,
      userId: topup.userId,
      status: { in: [TopupStatus.PENDING, TopupStatus.PAID] },
    },
  });
  if (userUses > promo.maxUsesPerUser) return;
  if (promo.maxUses !== null) {
    const totalUses = await tx.topupTransaction.count({
      where: {
        promoCodeId: promo.id,
        status: { in: [TopupStatus.PENDING, TopupStatus.PAID] },
      },
    });
    if (totalUses > promo.maxUses) return;
  }

  await tx.promoRedemption.create({
    data: {
      promoCodeId: promo.id,
      userId: topup.userId,
      topupTransactionId: topup.id,
      discountAmount: topup.promoDiscount,
      bonusCredits: topup.promoBonusCredits,
    },
  });

  if (topup.promoBonusCredits > 0) {
    const wallet = await tx.wallet.upsert({
      where: { userId: topup.userId },
      update: { balance: { increment: topup.promoBonusCredits } },
      create: { userId: topup.userId, balance: topup.promoBonusCredits },
    });
    await tx.walletTransaction.create({
      data: {
        userId: topup.userId,
        type: 'promo_bonus',
        amount: topup.promoBonusCredits,
        balanceAfter: wallet.balance,
        note: `Bonus promo ${promo.code} untuk top up ${topup.id}.`,
      },
    });
  }
}
