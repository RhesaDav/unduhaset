import crypto from 'node:crypto';
import { Prisma, TopupStatus, type Notification } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import { getCreditSetting } from '@server/modules/credit-settings/credit-settings.service';
import {
  createNotificationInTx,
  publishNotifications,
} from '@server/modules/notifications/notifications.service';
import { applyPromoRedemption, resolvePromoForTopup } from '@server/modules/promos/promos.service';
import {
  evaluateReferralTopupReward,
  getReferralProgramSetting,
} from '@server/modules/referrals/referrals.service';
import { markBundlePurchasePaid } from '@server/modules/bundles/bundles.service';
import { AppError } from '@server/utils/AppError';
import {
  cancelQrisInvoice,
  createQrisInvoice,
  getQrisInvoice,
  type QrisInvoice,
} from './qrisGateway.service';
import type { AdminTopupQueryInput } from './wallet.schema';

function mapStatus(status: QrisInvoice['status']): TopupStatus {
  switch (status) {
    case 'paid':
      return TopupStatus.PAID;
    case 'expired':
      return TopupStatus.EXPIRED;
    case 'cancelled':
      return TopupStatus.CANCELLED;
    default:
      return TopupStatus.PENDING;
  }
}

async function markTopupPaid(topupId: string, paidAtStr?: string | null) {
  const outbox: Notification[] = [];
  const topup = await prisma.$transaction(async (tx) => {
    const topup = await tx.topupTransaction.findUnique({ where: { id: topupId } });
    if (!topup) {
      throw new AppError('Transaksi top up tidak ditemukan.', 404);
    }

    if (topup.status === TopupStatus.PAID) {
      return topup;
    }

    // Allow PENDING/EXPIRED/CANCELLED -> PAID: if the gateway reports money
    // received (e.g. user scanned the QR right before a cancel/expire), the
    // credits must still be granted.
    const paidTransition = await tx.topupTransaction.updateMany({
      where: { id: topup.id, status: { not: TopupStatus.PAID } },
      data: {
        status: TopupStatus.PAID,
        paidAt: paidAtStr ? new Date(paidAtStr) : new Date(),
      },
    });
    if (paidTransition.count === 0) {
      return tx.topupTransaction.findUniqueOrThrow({ where: { id: topup.id } });
    }

    const updatedTopup = await tx.topupTransaction.findUniqueOrThrow({ where: { id: topup.id } });

    const wallet = await tx.wallet.upsert({
      where: { userId: topup.userId },
      update: { balance: { increment: topup.credits } },
      create: { userId: topup.userId, balance: topup.credits },
    });

    await tx.walletTransaction.create({
      data: {
        userId: topup.userId,
        type: 'qris_topup',
        amount: topup.credits,
        balanceAfter: wallet.balance,
        note: `Top up saldo via QRIS (${topup.orderId})`,
      },
    });

    const promoOutcome = await applyPromoRedemption(tx, updatedTopup);

    // If quota/eligibility changed between invoice creation and payment, the bonus is
    // revoked locally (see applyPromoRedemption). Tell the user instead of failing silently.
    if (
      promoOutcome.status === 'skipped-ineligible' ||
      promoOutcome.status === 'skipped-quota' ||
      promoOutcome.status === 'skipped-missing'
    ) {
      const codeLabel = promoOutcome.code ? ` ${promoOutcome.code}` : '';
      const reason =
        promoOutcome.status === 'skipped-ineligible'
          ? 'karena Anda sudah memiliki top up yang lunas'
          : promoOutcome.status === 'skipped-quota'
            ? 'karena kuota kode promo sudah habis'
            : 'karena kode promo sudah tidak tersedia';
      outbox.push(
        await createNotificationInTx(tx, {
          userId: updatedTopup.userId,
          type: 'wallet.promo.skipped',
          title: 'Bonus promo tidak dapat diberikan',
          body: `Kode promo${codeLabel} tidak dapat diterapkan ${reason}. Kredit dari top up tetap masuk ke saldo Anda.`,
          data: { topupId: updatedTopup.id, promoCodeId: updatedTopup.promoCodeId },
        }),
      );
    }

    outbox.push(
      await createNotificationInTx(tx, {
        userId: topup.userId,
        type: 'wallet.topup.paid',
        title: 'Top up berhasil',
        body: `${topup.credits} kredit telah ditambahkan. Saldo Anda sekarang ${wallet.balance} kredit.`,
        data: { topupId: topup.id, credits: topup.credits, balance: wallet.balance },
      }),
    );

    const creditSetting = await tx.creditSetting.findUnique({ where: { id: 'default' } });
    const rupiahPerCredit =
      creditSetting?.rupiahPerCredit ??
      (updatedTopup.credits > 0 ? Math.floor(updatedTopup.amount / updatedTopup.credits) : 100);
    await evaluateReferralTopupReward(tx, updatedTopup.id, rupiahPerCredit, outbox);

    return updatedTopup;
  });

  publishNotifications(outbox);
  return topup;
}

export async function createTopup(userId: string, amount: number, promoCode?: string) {
  const creditSetting = await getCreditSetting();
  if (!creditSetting.rupiahPerCredit) {
    throw new AppError('Harga 1 kredit belum diatur admin.', 409);
  }
  if (amount % creditSetting.rupiahPerCredit !== 0) {
    throw new AppError('Nominal harus kelipatan harga 1 kredit.', 400);
  }
  const credits = amount / creditSetting.rupiahPerCredit;
  const pendingCount = await prisma.topupTransaction.count({
    where: { userId, status: TopupStatus.PENDING },
  });
  if (pendingCount >= 3) {
    throw new AppError(
      'Masih ada tagihan QRIS yang menunggu pembayaran. Selesaikan atau batalkan dulu.',
      429,
    );
  }
  if (promoCode?.trim()) {
    const [refSetting, refUser, paidCount] = await Promise.all([
      getReferralProgramSetting(),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          referredByUserId: true,
          referralQualifiedAt: true,
          referralDisqualifiedAt: true,
        },
      }),
      prisma.topupTransaction.count({ where: { userId, status: TopupStatus.PAID } }),
    ]);
    if (
      refSetting.isActive &&
      refUser?.referredByUserId &&
      !refUser.referralQualifiedAt &&
      !refUser.referralDisqualifiedAt &&
      paidCount === 0 &&
      amount >= refSetting.minFirstTopupRupiah
    ) {
      throw new AppError(
        'Kode promo tidak dapat digabung dengan bonus referral top up pertama.',
        400,
      );
    }
  }
  const promo = promoCode?.trim() ? await resolvePromoForTopup(userId, promoCode, amount) : null;
  const chargeAmount = promo?.chargeAmount ?? amount;
  const orderId = `TOPUP-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const invoice = await createQrisInvoice(chargeAmount, orderId);

  return prisma.topupTransaction.create({
    data: {
      userId,
      orderId,
      providerRef: invoice.id,
      amount: invoice.amount,
      credits,
      promoCodeId: promo?.promoCodeId ?? null,
      promoDiscount: promo?.promoDiscount ?? 0,
      promoBonusCredits: promo?.promoBonusCredits ?? 0,
      uniqueCode: invoice.unique_code ?? 0,
      totalAmount: invoice.total_amount,
      status: mapStatus(invoice.status),
      qrisString: invoice.qris_string,
      qrImageUrl: invoice.qr_image_url,
      expiresAt: new Date(invoice.expires_at),
      paidAt: invoice.paid_at ? new Date(invoice.paid_at) : null,
    },
    select: {
      id: true,
      orderId: true,
      amount: true,
      credits: true,
      uniqueCode: true,
      totalAmount: true,
      status: true,
      qrisString: true,
      qrImageUrl: true,
      expiresAt: true,
      paidAt: true,
      promoCodeId: true,
      promoDiscount: true,
      promoBonusCredits: true,
      promoCode: { select: { code: true } },
      createdAt: true,
    },
  });
}

export async function listTopups(userId: string) {
  // Lazily expire stale pending invoices whose gateway-side expiry has passed.
  await prisma.topupTransaction.updateMany({
    where: { userId, status: TopupStatus.PENDING, expiresAt: { lt: new Date() } },
    data: { status: TopupStatus.EXPIRED },
  });
  return prisma.topupTransaction.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 25,
    select: {
      id: true,
      orderId: true,
      amount: true,
      credits: true,
      uniqueCode: true,
      totalAmount: true,
      status: true,
      qrisString: true,
      qrImageUrl: true,
      expiresAt: true,
      paidAt: true,
      promoCodeId: true,
      promoDiscount: true,
      promoBonusCredits: true,
      promoCode: { select: { code: true } },
      createdAt: true,
    },
  });
}

export async function getTopupStatus(userId: string, id: string) {
  const topup = await prisma.topupTransaction.findFirst({
    where: { id, userId },
  });

  if (!topup) {
    throw new AppError('Transaksi top up tidak ditemukan.', 404);
  }

  if (topup.status === TopupStatus.PENDING && topup.providerRef) {
    try {
      const invoice = await getQrisInvoice(topup.providerRef);
      const nextStatus = mapStatus(invoice.status);

      if (nextStatus === TopupStatus.PAID) {
        return markTopupPaid(topup.id, invoice.paid_at);
      }

      if (nextStatus !== topup.status) {
        return prisma.topupTransaction.update({
          where: { id: topup.id },
          data: { status: nextStatus },
        });
      }
    } catch {
      // Return current DB state if upstream check temporarily fails
    }
  }

  return topup;
}

export async function cancelTopup(userId: string, id: string) {
  const topup = await prisma.topupTransaction.findFirst({
    where: { id, userId },
  });

  if (!topup) {
    throw new AppError('Transaksi top up tidak ditemukan.', 404);
  }

  if (topup.status !== TopupStatus.PENDING) {
    throw new AppError('Hanya transaksi pending yang dapat dibatalkan.', 400);
  }

  if (topup.providerRef) {
    let invoice: QrisInvoice | null = null;
    try {
      invoice = await getQrisInvoice(topup.providerRef);
    } catch {
      invoice = null;
    }
    if (invoice) {
      const nextStatus = mapStatus(invoice.status);
      if (nextStatus === TopupStatus.PAID) {
        throw new AppError('Pembayaran untuk tagihan ini sudah diterima.', 409);
      }
      if (nextStatus !== TopupStatus.PENDING) {
        return prisma.topupTransaction.update({
          where: { id: topup.id },
          data: { status: nextStatus },
        });
      }
    }
    try {
      await cancelQrisInvoice(topup.providerRef);
    } catch {
      // Gateway unreachable or cancel rejected: still allow local cancellation.
      // If the user ends up paying anyway, the paid webhook credits the wallet.
    }
  }

  return prisma.topupTransaction.update({
    where: { id: topup.id },
    data: { status: TopupStatus.CANCELLED },
  });
}

export async function listAdminTopups(query: AdminTopupQueryInput) {
  const { page, limit, search, status, sortBy, sortDir } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.TopupTransactionWhereInput = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { orderId: { contains: search, mode: 'insensitive' } },
            { user: { name: { contains: search, mode: 'insensitive' } } },
            { user: { email: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.TopupTransactionOrderByWithRelationInput[] = [
    sortBy === 'createdAt' ? { createdAt: sortDir } : { [sortBy]: sortDir },
    { createdAt: 'desc' },
    { id: 'asc' },
  ];

  const [topups, total] = await Promise.all([
    prisma.topupTransaction.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: { select: { name: true } },
          },
        },
        promoCode: { select: { code: true } },
      },
    }),
    prisma.topupTransaction.count({ where }),
  ]);

  return {
    topups,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function processTopupWebhook(payload: {
  event?: string;
  id?: string;
  order_id?: string;
  status?: string;
  paid_at?: string | null;
  amount?: number;
}) {
  const topup = await prisma.topupTransaction.findFirst({
    where: {
      OR: [
        ...(payload.order_id ? [{ orderId: payload.order_id }] : []),
        ...(payload.id ? [{ providerRef: payload.id }] : []),
      ],
    },
  });

  if (payload.order_id?.startsWith('BUNDLE-')) {
    if (payload.status === 'paid' || payload.event === 'invoice.paid') {
      return markBundlePurchasePaid(payload.id ?? '', payload.order_id);
    }
    return null;
  }

  if (!topup) {
    return null;
  }

  if (payload.status === 'paid' || payload.event === 'invoice.paid') {
    // Underpayment guard: if the gateway reports the received amount and it is
    // below the invoiced total, do not credit — flag for manual review instead.
    if (
      typeof payload.amount === 'number' &&
      payload.amount > 0 &&
      payload.amount < topup.totalAmount
    ) {
      console.warn(
        `[topup] Pembayaran kurang untuk ${topup.orderId}: diterima ${payload.amount}, tagihan ${topup.totalAmount}. Kredit tidak diberikan.`,
      );
      return topup;
    }
    return markTopupPaid(topup.id, payload.paid_at);
  }

  if (
    payload.status === 'expired' ||
    payload.status === 'cancelled' ||
    payload.event === 'invoice.expired' ||
    payload.event === 'invoice.cancelled'
  ) {
    const nextStatus =
      payload.status === 'expired' || payload.event === 'invoice.expired'
        ? TopupStatus.EXPIRED
        : TopupStatus.CANCELLED;
    if (topup.status === TopupStatus.PENDING) {
      return prisma.topupTransaction.update({
        where: { id: topup.id },
        data: { status: nextStatus },
      });
    }
  }

  return topup;
}
