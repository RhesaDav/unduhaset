import { TopupStatus, type Prisma, type PromoCode, type PromoType } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { AppError } from '@server/utils/AppError';
import type { PromoCodeInput, PromoUpdateInput } from './promos.schema';

const MIN_QRIS_AMOUNT = 10_000;

type PromoClient = Prisma.TransactionClient;

interface PromoValidationInput {
  type: PromoType;
  value: number;
  productId?: string | null;
  startsAt?: Date | null;
  expiresAt?: Date | null;
}

export function isDownloadPromo(type: PromoType) {
  return type === 'PRODUCT_FREE' || type === 'PRODUCT_PERCENT';
}

export function isFirstTopupPromo(type: PromoType) {
  return type === 'FIRST_TOPUP_BONUS';
}

/**
 * A first-top-up promo only makes sense while the user has never paid for a top up.
 * The current (still pending) transaction is excluded when checking at redemption time.
 */
async function assertFirstTopupEligible(
  userId: string,
  client: PromoClient = prisma,
  excludeTopupId?: string,
) {
  const paidCount = await client.topupTransaction.count({
    where: {
      userId,
      status: TopupStatus.PAID,
      ...(excludeTopupId ? { id: { not: excludeTopupId } } : {}),
    },
  });
  if (paidCount > 0) {
    throw new AppError(
      'Bonus top up pertama hanya berlaku sebelum Anda memiliki top up yang lunas.',
      400,
    );
  }
}

function isBonusPromo(type: PromoType) {
  return type === 'BONUS_CREDITS' || isFirstTopupPromo(type);
}

/**
 * A top-up only consumes promo quota while it is paid or still payable.
 * Expired/cancelled invoices must not lock quota forever.
 */
function topupUsageWhere(promoCodeId: string): Prisma.TopupTransactionWhereInput {
  return {
    promoCodeId,
    OR: [
      { status: TopupStatus.PAID },
      { status: TopupStatus.PENDING, expiresAt: { gt: new Date() } },
    ],
  };
}

function assertPromoInputValid(input: PromoValidationInput) {
  if ((input.type === 'PERCENT' || input.type === 'PRODUCT_PERCENT') && input.value > 100) {
    throw new AppError('Diskon persen maksimal 100.', 400);
  }
  if (isDownloadPromo(input.type) && !input.productId) {
    throw new AppError('Pilih produk yang mendapat promo unduhan.', 400);
  }
  if (!isDownloadPromo(input.type) && input.productId) {
    throw new AppError('Produk hanya dipakai untuk promo unduhan.', 400);
  }
  if (input.startsAt && input.expiresAt && input.expiresAt.getTime() <= input.startsAt.getTime()) {
    throw new AppError('Tanggal berakhir harus setelah tanggal mulai.', 400);
  }
}

export async function listPromos() {
  const [promos, pending] = await Promise.all([
    prisma.promoCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        product: { select: { id: true, name: true, providerId: true } },
        _count: { select: { redemptions: true } },
      },
    }),
    prisma.topupTransaction.groupBy({
      by: ['promoCodeId'],
      where: {
        promoCodeId: { not: null },
        status: TopupStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
      _count: { _all: true },
    }),
  ]);
  const pendingByPromo = new Map(pending.map((row) => [row.promoCodeId, row._count._all]));
  return promos.map((promo) => ({
    ...promo,
    pendingUses: pendingByPromo.get(promo.id) ?? 0,
  }));
}

export async function listPromoProducts() {
  return prisma.product.findMany({
    select: { id: true, name: true, providerId: true, priceCredits: true, isActive: true },
    orderBy: { name: 'asc' },
  });
}

export async function createPromo(input: PromoCodeInput) {
  assertPromoInputValid(input);
  const existing = await prisma.promoCode.findUnique({ where: { code: input.code } });
  if (existing) throw new AppError('Kode promo sudah digunakan.', 409);
  return prisma.promoCode.create({
    data: {
      ...input,
      productId: isDownloadPromo(input.type) ? (input.productId ?? null) : null,
    },
  });
}

export async function updatePromo(id: string, input: PromoUpdateInput) {
  const promo = await prisma.promoCode.findUnique({ where: { id } });
  if (!promo) throw new AppError('Kode promo tidak ditemukan.', 404);

  const nextType = input.type ?? promo.type;
  const nextProductId = isDownloadPromo(nextType)
    ? input.productId !== undefined
      ? input.productId
      : promo.productId
    : null;

  assertPromoInputValid({
    type: nextType,
    value: input.value ?? promo.value,
    productId: nextProductId,
    startsAt: input.startsAt !== undefined ? input.startsAt : promo.startsAt,
    expiresAt: input.expiresAt !== undefined ? input.expiresAt : promo.expiresAt,
  });

  if (input.code && input.code !== promo.code) {
    const existing = await prisma.promoCode.findUnique({ where: { code: input.code } });
    if (existing) throw new AppError('Kode promo sudah digunakan.', 409);
  }
  return prisma.promoCode.update({
    where: { id },
    data: { ...input, productId: nextProductId },
  });
}

export async function deletePromo(id: string) {
  const redemptionCount = await prisma.promoRedemption.count({ where: { promoCodeId: id } });
  if (redemptionCount > 0) {
    throw new AppError(
      'Kode promo sudah pernah dipakai. Nonaktifkan saja agar riwayat tetap tersimpan.',
      409,
    );
  }

  const activePendingCount = await prisma.topupTransaction.count({
    where: {
      promoCodeId: id,
      status: TopupStatus.PENDING,
      expiresAt: { gt: new Date() },
    },
  });
  if (activePendingCount > 0) {
    throw new AppError(
      'Masih ada tagihan top up yang menunggu pembayaran dengan kode promo ini. Nonaktifkan saja agar tagihan tetap sah.',
      409,
    );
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
  if (isDownloadPromo(promo.type)) {
    throw new AppError(
      'Kode promo ini otomatis berlaku saat mengunduh produk terkait, bukan untuk top up.',
      400,
    );
  }
  if (isFirstTopupPromo(promo.type)) {
    await assertFirstTopupEligible(userId);
  }

  const userUses = await prisma.topupTransaction.count({
    where: { ...topupUsageWhere(promo.id), userId },
  });
  if (userUses >= promo.maxUsesPerUser) {
    throw new AppError('Kode promo sudah dipakai akun ini.', 400);
  }
  if (promo.maxUses !== null) {
    const totalUses = await prisma.topupTransaction.count({
      where: topupUsageWhere(promo.id),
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
    bonusCredits: isBonusPromo(promo.type) ? promo.value : 0,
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
    promoBonusCredits: isBonusPromo(promo.type) ? promo.value : 0,
    chargeAmount: amount - discountAmount,
  };
}

export type PromoRedemptionOutcome =
  | { status: 'none' }
  | { status: 'applied' }
  | { status: 'skipped-ineligible' | 'skipped-quota' | 'skipped-missing'; code?: string };

/**
 * Clears a bonus that could not be granted so the transaction no longer claims
 * credits that were never added to the wallet. Percentage discounts that were
 * already charged are left untouched.
 */
async function revokePromoBonus(
  tx: Prisma.TransactionClient,
  topup: { id: string; promoBonusCredits: number },
) {
  if (topup.promoBonusCredits <= 0) return;
  await tx.topupTransaction.update({
    where: { id: topup.id },
    data: { promoBonusCredits: 0 },
  });
  topup.promoBonusCredits = 0;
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
): Promise<PromoRedemptionOutcome> {
  if (!topup.promoCodeId || (topup.promoDiscount === 0 && topup.promoBonusCredits === 0)) {
    return { status: 'none' };
  }

  const promo = await tx.promoCode.findUnique({ where: { id: topup.promoCodeId } });
  if (!promo) {
    await revokePromoBonus(tx, topup);
    return { status: 'skipped-missing' };
  }

  if (isFirstTopupPromo(promo.type)) {
    try {
      await assertFirstTopupEligible(topup.userId, tx, topup.id);
    } catch {
      // The user already paid for another top up; skip the bonus instead of failing the webhook.
      await revokePromoBonus(tx, topup);
      return { status: 'skipped-ineligible', code: promo.code };
    }
  }

  const userUses = await tx.topupTransaction.count({
    where: { ...topupUsageWhere(promo.id), userId: topup.userId },
  });
  // The current top up is already part of this count, so allow exactly maxUsesPerUser.
  if (userUses > promo.maxUsesPerUser) {
    await revokePromoBonus(tx, topup);
    return { status: 'skipped-quota', code: promo.code };
  }
  if (promo.maxUses !== null) {
    const totalUses = await tx.topupTransaction.count({
      where: topupUsageWhere(promo.id),
    });
    if (totalUses > promo.maxUses) {
      await revokePromoBonus(tx, topup);
      return { status: 'skipped-quota', code: promo.code };
    }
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

  return { status: 'applied' };
}

const DOWNLOAD_PROMO_TYPES: PromoType[] = ['PRODUCT_FREE', 'PRODUCT_PERCENT'];

function activeDownloadPromoWhere(now = new Date()): Prisma.PromoCodeWhereInput {
  return {
    type: { in: DOWNLOAD_PROMO_TYPES },
    isActive: true,
    productId: { not: null },
    AND: [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    ],
  };
}

/**
 * Remaining downloads for one user, capped by the global quota when present.
 * Global numbers stay internal; the UI only shows the per-account result.
 */
export function computeDownloadPromoRemaining(input: {
  maxUsesPerUser: number;
  maxUses: number | null;
  userUses: number;
  totalUses: number;
}) {
  const perUserRemaining = Math.max(0, input.maxUsesPerUser - input.userUses);
  if (input.maxUses === null) return perUserRemaining;
  return Math.min(perUserRemaining, Math.max(0, input.maxUses - input.totalUses));
}

async function getDownloadPromoUsage(
  promoIds: string[],
  userId: string,
  client: PromoClient = prisma,
) {
  const userUses = new Map<string, number>();
  const totalUses = new Map<string, number>();
  if (promoIds.length === 0) return { userUses, totalUses };

  const [total, mine] = await Promise.all([
    client.promoRedemption.groupBy({
      by: ['promoCodeId'],
      where: { promoCodeId: { in: promoIds }, downloadOrderId: { not: null } },
      _count: { _all: true },
    }),
    client.promoRedemption.groupBy({
      by: ['promoCodeId'],
      where: { promoCodeId: { in: promoIds }, userId, downloadOrderId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  for (const row of total) totalUses.set(row.promoCodeId, row._count._all);
  for (const row of mine) userUses.set(row.promoCodeId, row._count._all);
  return { userUses, totalUses };
}

export function resolveDownloadDiscount(
  promo: { type: PromoType; value: number },
  priceCredits: number,
) {
  if (promo.type === 'PRODUCT_FREE') return priceCredits;
  if (promo.type === 'PRODUCT_PERCENT') {
    return Math.min(priceCredits, Math.floor((priceCredits * promo.value) / 100));
  }
  return 0;
}

type DownloadPromo = PromoCode;

export type DownloadPromoCheck =
  | { status: 'ok'; promo: DownloadPromo; remainingUses: number }
  | {
      status:
        | 'not-found'
        | 'not-download'
        | 'inactive'
        | 'expired'
        | 'product-mismatch'
        | 'product-unavailable'
        | 'quota-exhausted';
    };

type PromoErrorStatus = Exclude<DownloadPromoCheck['status'], 'ok'>;

const DOWNLOAD_PROMO_ERRORS: Record<PromoErrorStatus, string> = {
  'not-found': 'Kode promo tidak ditemukan.',
  'not-download': 'Kode ini bukan promo unduhan. Promo top up dipakai di halaman Dompet.',
  inactive: 'Kode promo sedang tidak aktif.',
  expired: 'Kode promo sudah kedaluwarsa.',
  'product-mismatch': 'Kode promo ini belum terhubung ke produk unduhan. Hubungi admin.',
  'product-unavailable': 'Produk untuk kode promo ini sedang tidak tersedia.',
  'quota-exhausted': 'Kuota promo sudah habis.',
};

function downloadPromoError(status: PromoErrorStatus) {
  return new AppError(DOWNLOAD_PROMO_ERRORS[status], status === 'quota-exhausted' ? 409 : 400);
}

/**
 * Validate a download promo code at claim time. The code is bound to one
 * product, and claiming never consumes quota — quota is spent per download.
 */
export async function resolveDownloadPromoCode(
  userId: string,
  code: string,
  client: PromoClient = prisma,
): Promise<DownloadPromoCheck> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { status: 'not-found' };

  const promo = await client.promoCode.findUnique({ where: { code: normalized } });
  if (!promo) return { status: 'not-found' };
  if (!isDownloadPromo(promo.type)) return { status: 'not-download' };
  if (!promo.isActive) return { status: 'inactive' };

  const now = new Date();
  if ((promo.startsAt && promo.startsAt > now) || (promo.expiresAt && promo.expiresAt <= now)) {
    return { status: 'expired' };
  }
  if (!promo.productId) return { status: 'product-mismatch' };

  const usage = await getDownloadPromoUsage([promo.id], userId, client);
  const remainingUses = computeDownloadPromoRemaining({
    maxUsesPerUser: promo.maxUsesPerUser,
    maxUses: promo.maxUses,
    userUses: usage.userUses.get(promo.id) ?? 0,
    totalUses: usage.totalUses.get(promo.id) ?? 0,
  });
  if (remainingUses <= 0) return { status: 'quota-exhausted' };

  return { status: 'ok', promo, remainingUses };
}

export interface ClaimedDownloadPromo {
  id: string;
  code: string;
  description: string | null;
  type: PromoType;
  value: number;
  expiresAt: Date | null;
  claimedAt: Date;
  remainingUses: number;
  product: {
    id: string;
    name: string;
    providerId: string;
    priceCredits: number;
  };
}

/**
 * Save a code to the member's account so it applies automatically on later
 * downloads. Claiming the same code twice is harmless (idempotent).
 */
export async function claimDownloadPromo(
  userId: string,
  code: string,
  client: PromoClient = prisma,
) {
  const check = await resolveDownloadPromoCode(userId, code, client);
  if (check.status !== 'ok') throw downloadPromoError(check.status);

  const promo = check.promo;
  const product = promo.productId
    ? await client.product.findUnique({
        where: { id: promo.productId },
        select: { id: true, name: true, providerId: true, priceCredits: true, isActive: true },
      })
    : null;
  if (!product) throw downloadPromoError('product-mismatch');
  if (!product.isActive) throw downloadPromoError('product-unavailable');

  let claim = await client.promoClaim.findUnique({
    where: { promoCodeId_userId: { promoCodeId: promo.id, userId } },
  });
  const alreadyClaimed = Boolean(claim);

  if (!claim) {
    try {
      claim = await client.promoClaim.create({ data: { promoCodeId: promo.id, userId } });
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error;
      claim = await client.promoClaim.findUniqueOrThrow({
        where: { promoCodeId_userId: { promoCodeId: promo.id, userId } },
      });
    }
  }

  return {
    alreadyClaimed,
    promo: {
      id: promo.id,
      code: promo.code,
      description: promo.description,
      type: promo.type,
      value: promo.value,
      expiresAt: promo.expiresAt,
      claimedAt: claim.createdAt,
      remainingUses: check.remainingUses,
      product: {
        id: product.id,
        name: product.name,
        providerId: product.providerId,
        priceCredits: product.priceCredits,
      },
    } satisfies ClaimedDownloadPromo,
  };
}

/**
 * Claimed promos still usable by this member. Codes the member never typed are
 * deliberately never listed, so promo codes do not leak to everyone.
 */
export async function listClaimedDownloadPromos(
  userId: string,
  client: PromoClient = prisma,
): Promise<ClaimedDownloadPromo[]> {
  const claims = await client.promoClaim.findMany({
    where: {
      userId,
      promoCode: { ...activeDownloadPromoWhere(), product: { isActive: true } },
    },
    include: {
      promoCode: {
        include: {
          product: { select: { id: true, name: true, providerId: true, priceCredits: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const usage = await getDownloadPromoUsage(
    claims.map((claim) => claim.promoCodeId),
    userId,
    client,
  );

  return claims.flatMap((claim) => {
    const promo = claim.promoCode;
    if (!promo.product) return [];
    const remainingUses = computeDownloadPromoRemaining({
      maxUsesPerUser: promo.maxUsesPerUser,
      maxUses: promo.maxUses,
      userUses: usage.userUses.get(promo.id) ?? 0,
      totalUses: usage.totalUses.get(promo.id) ?? 0,
    });
    if (remainingUses <= 0) return [];
    return [
      {
        id: promo.id,
        code: promo.code,
        description: promo.description,
        type: promo.type,
        value: promo.value,
        expiresAt: promo.expiresAt,
        claimedAt: claim.createdAt,
        remainingUses,
        product: promo.product,
      },
    ];
  });
}

/**
 * Best claimed promo per product for quote rendering. Used to auto-apply the
 * promo the member already claimed before starting a download.
 */
export async function getClaimedDownloadPromosForProducts(
  userId: string,
  productIds: string[],
  client: PromoClient = prisma,
) {
  const uniqueIds = [...new Set(productIds.filter(Boolean))];
  const result = new Map<string, { promo: DownloadPromo; remainingUses: number }>();
  if (uniqueIds.length === 0) return result;

  const claims = await client.promoClaim.findMany({
    where: {
      userId,
      promoCode: { ...activeDownloadPromoWhere(), productId: { in: uniqueIds } },
    },
    include: { promoCode: true },
  });
  if (claims.length === 0) return result;

  const usage = await getDownloadPromoUsage(
    claims.map((claim) => claim.promoCodeId),
    userId,
    client,
  );
  const sorted = [...claims].sort((a, b) => {
    const expiresA = a.promoCode.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
    const expiresB = b.promoCode.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
    if (expiresA !== expiresB) return expiresA - expiresB;
    return a.promoCode.createdAt.getTime() - b.promoCode.createdAt.getTime();
  });

  for (const claim of sorted) {
    const promo = claim.promoCode;
    if (!promo.productId || result.has(promo.productId)) continue;
    const remainingUses = computeDownloadPromoRemaining({
      maxUsesPerUser: promo.maxUsesPerUser,
      maxUses: promo.maxUses,
      userUses: usage.userUses.get(promo.id) ?? 0,
      totalUses: usage.totalUses.get(promo.id) ?? 0,
    });
    if (remainingUses <= 0) continue;
    result.set(promo.productId, { promo, remainingUses });
  }
  return result;
}
