import crypto from 'node:crypto';
import { BundlePaymentMethod, BundlePurchaseStatus, Prisma, type Notification } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import {
  createNotificationInTx,
  publishNotifications,
} from '@server/modules/notifications/notifications.service';
import { createQrisInvoice, getQrisInvoice } from '@server/modules/wallet/qrisGateway.service';
import { AppError } from '@server/utils/AppError';
import type { BundleInput } from './bundles.schema';
import { fulfillmentSnapshot, fulfillmentSnapshotSchema } from './bundleSnapshot';

async function getRupiahPerCredit(tx: Prisma.TransactionClient | typeof prisma = prisma): Promise<number> {
  const setting = await tx.creditSetting.findUnique({ where: { id: 'default' } });
  return setting?.rupiahPerCredit ?? 100;
}

export async function listPublicBundles() {
  const [bundles, rupiahPerCredit] = await Promise.all([
    prisma.productBundle.findMany({
      where: { isActive: true },
      orderBy: [{ priceCredits: 'asc' }, { createdAt: 'desc' }],
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, providerId: true, priceCredits: true } },
          },
        },
      },
    }),
    getRupiahPerCredit(),
  ]);

  return bundles.map((b) => ({
    ...b,
    priceRupiah: b.priceCredits * rupiahPerCredit,
  }));
}

export async function listAdminBundles() {
  const [bundles, rupiahPerCredit] = await Promise.all([
    prisma.productBundle.findMany({
      orderBy: [{ createdAt: 'desc' }],
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, providerId: true, priceCredits: true } },
          },
        },
        _count: { select: { purchases: { where: { status: BundlePurchaseStatus.PAID } } } },
      },
    }),
    getRupiahPerCredit(),
  ]);

  return bundles.map((b) => ({
    ...b,
    priceRupiah: b.priceCredits * rupiahPerCredit,
    paidPurchaseCount: b._count.purchases,
  }));
}

export async function createBundle(input: BundleInput) {
  return prisma.productBundle.create({
    data: {
      name: input.name,
      description: input.description ?? null,
      priceCredits: input.priceCredits,
      validDays: input.validDays ?? null,
      isActive: input.isActive,
      items: {
        create: input.items.map((item) => ({
          productId: item.productId,
          quota: item.quota,
        })),
      },
    },
    include: {
      items: {
        include: {
          product: { select: { id: true, name: true, providerId: true, priceCredits: true } },
        },
      },
    },
  });
}

export async function updateBundle(id: string, input: BundleInput) {
  const existing = await prisma.productBundle.findUnique({ where: { id } });
  if (!existing) throw new AppError('Paket tidak ditemukan.', 404);

  return prisma.$transaction(async (tx) => {
    await tx.productBundleItem.deleteMany({ where: { bundleId: id } });
    return tx.productBundle.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description ?? null,
        priceCredits: input.priceCredits,
        validDays: input.validDays ?? null,
        isActive: input.isActive,
        items: {
          create: input.items.map((item) => ({
            productId: item.productId,
            quota: item.quota,
          })),
        },
      },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, providerId: true, priceCredits: true } },
          },
        },
      },
    });
  });
}

export async function deleteBundle(id: string) {
  const existing = await prisma.productBundle.findUnique({
    where: { id },
    include: { _count: { select: { purchases: true } } },
  });
  if (!existing) throw new AppError('Paket tidak ditemukan.', 404);
  if (existing._count.purchases > 0) {
    return prisma.productBundle.update({
      where: { id },
      data: { isActive: false },
    });
  }
  return prisma.productBundle.delete({ where: { id } });
}

export async function getMyBundleEntitlements(userId: string) {
  const now = new Date();
  const entitlements = await prisma.bundleEntitlement.findMany({
    where: {
      userId,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
    include: {
      product: { select: { id: true, name: true, providerId: true, priceCredits: true } },
      bundlePurchase: {
        select: {
          id: true,
          orderId: true,
          bundle: { select: { id: true, name: true } },
        },
      },
    },
  });

  return entitlements.filter((e) => e.quotaUsed < e.quotaTotal);
}

export async function getMyBundlePurchases(userId: string) {
  return prisma.bundlePurchase.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      bundle: { select: { id: true, name: true } },
    },
  });
}

export async function getMyBundlePurchaseStatus(userId: string, id: string) {
  const purchase = await prisma.bundlePurchase.findFirst({
    where: { id, userId },
    include: {
      bundle: { select: { id: true, name: true } },
    },
  });

  if (!purchase) {
    throw new AppError('Transaksi pembelian paket tidak ditemukan.', 404);
  }

  if (purchase.status === BundlePurchaseStatus.PENDING && purchase.providerRef) {
    try {
      const invoice = await getQrisInvoice(purchase.providerRef);
      if (invoice.status === 'paid') {
        const paid = await markBundlePurchasePaid(
          purchase.providerRef,
          purchase.orderId,
        );
        if (paid) {
          const refreshed = await prisma.bundlePurchase.findUnique({
            where: { id: purchase.id },
            include: { bundle: { select: { id: true, name: true } } },
          });
          if (refreshed) return refreshed;
        }
      } else if (invoice.status === 'expired' || invoice.status === 'cancelled') {
        const nextStatus =
          invoice.status === 'expired'
            ? BundlePurchaseStatus.EXPIRED
            : BundlePurchaseStatus.CANCELLED;
        await prisma.bundlePurchase.updateMany({
          where: { id: purchase.id, status: BundlePurchaseStatus.PENDING },
          data: { status: nextStatus },
        });
        return prisma.bundlePurchase.findUniqueOrThrow({
          where: { id: purchase.id },
          include: { bundle: { select: { id: true, name: true } } },
        });
      }
    } catch {
      // Return current DB state if upstream check temporarily fails
    }
  }

  return purchase;
}

async function createEntitlementsForPurchaseInTx(
  tx: Prisma.TransactionClient,
  purchaseId: string,
  userId: string,
  validDays: number | null,
  items: { productId: string; quota: number }[],
) {
  const expiresAt = validDays ? new Date(Date.now() + validDays * 86_400_000) : null;
  for (const item of items) {
    await tx.bundleEntitlement.upsert({
      where: {
        bundlePurchaseId_productId: {
          bundlePurchaseId: purchaseId,
          productId: item.productId,
        },
      },
      update: {},
      create: {
        userId,
        bundlePurchaseId: purchaseId,
        productId: item.productId,
        quotaTotal: item.quota,
        quotaUsed: 0,
        expiresAt,
      },
    });
  }
}

export async function purchaseBundleWithWallet(userId: string, bundleId: string) {
  const outbox: Notification[] = [];
  const purchase = await prisma.$transaction(async (tx) => {
    const bundle = await tx.productBundle.findUnique({
      where: { id: bundleId },
      include: { items: true },
    });
    if (!bundle || !bundle.isActive || bundle.items.length === 0) {
      throw new AppError('Paket tidak tersedia.', 404);
    }

    const wallet = await tx.wallet.findUnique({ where: { userId } });
    if (!wallet || wallet.balance < bundle.priceCredits) {
      throw new AppError('Saldo kredit tidak mencukupi untuk membeli paket ini.', 400);
    }

    const debit = await tx.wallet.updateMany({
      where: { userId, balance: { gte: bundle.priceCredits } },
      data: { balance: { decrement: bundle.priceCredits } },
    });
    if (debit.count !== 1) {
      throw new AppError('Saldo kredit tidak mencukupi untuk membeli paket ini.', 400);
    }
    const updatedWallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });

    const orderId = `BUNDLE-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const created = await tx.bundlePurchase.create({
      data: {
        userId,
        bundleId: bundle.id,
        orderId,
        paymentMethod: BundlePaymentMethod.WALLET,
        status: BundlePurchaseStatus.PAID,
        priceCredits: bundle.priceCredits,
        fulfillmentSnapshot: fulfillmentSnapshot(bundle),
        paidAt: new Date(),
      },
    });

    await tx.walletTransaction.create({
      data: {
        userId,
        type: 'bundle_purchase',
        amount: -bundle.priceCredits,
        balanceAfter: updatedWallet.balance,
        note: `Pembelian paket ${bundle.name} (${orderId})`,
      },
    });

    await createEntitlementsForPurchaseInTx(
      tx,
      created.id,
      userId,
      bundle.validDays,
      bundle.items,
    );

    outbox.push(
      await createNotificationInTx(tx, {
        userId,
        type: 'bundle.purchased',
        title: 'Paket berhasil dibeli',
        body: `Paket ${bundle.name} aktif dan kuota unduhan telah ditambahkan.`,
      }),
    );

    return created;
  });

  await publishNotifications(outbox);
  return purchase;
}

export async function createBundleQrisInvoice(userId: string, bundleId: string) {
  const [bundle, rupiahPerCredit, pendingCount] = await Promise.all([
    prisma.productBundle.findUnique({
      where: { id: bundleId },
      include: { items: true },
    }),
    getRupiahPerCredit(),
    prisma.bundlePurchase.count({
      where: {
        userId,
        paymentMethod: BundlePaymentMethod.QRIS,
        status: BundlePurchaseStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
    }),
  ]);

  if (!bundle || !bundle.isActive || bundle.items.length === 0) {
    throw new AppError('Paket tidak tersedia.', 404);
  }
  if (pendingCount >= 3) {
    throw new AppError(
      'Masih ada tagihan QRIS paket yang menunggu pembayaran. Selesaikan atau batalkan dulu.',
      429,
    );
  }

  const amountRupiah = bundle.priceCredits * rupiahPerCredit;
  const orderId = `BUNDLE-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const invoice = await createQrisInvoice(amountRupiah, orderId);

  return prisma.bundlePurchase.create({
    data: {
      userId,
      bundleId: bundle.id,
      orderId,
      providerRef: invoice.id,
      paymentMethod: BundlePaymentMethod.QRIS,
      status: BundlePurchaseStatus.PENDING,
      priceCredits: bundle.priceCredits,
      fulfillmentSnapshot: fulfillmentSnapshot(bundle),
      amountRupiah: invoice.amount,
      uniqueCode: invoice.unique_code,
      totalAmount: invoice.total_amount,
      qrisString: invoice.qris_string,
      qrImageUrl: invoice.qr_image_url,
      expiresAt: new Date(invoice.expires_at),
    },
  });
}

export async function markBundlePurchasePaid(providerRef: string, orderId?: string) {
  const purchase = await prisma.bundlePurchase.findFirst({
    where: orderId ? { OR: [{ providerRef }, { orderId }] } : { providerRef },
    include: { bundle: { include: { items: true } } },
  });
  if (!purchase) return null;
  if (purchase.status === BundlePurchaseStatus.PAID) return purchase;

  const outbox: Notification[] = [];
  const updated = await prisma.$transaction(async (tx) => {
    const snapshot = fulfillmentSnapshotSchema.safeParse(purchase.fulfillmentSnapshot);
    if (!snapshot.success) {
      throw new AppError('Rincian paket pembayaran perlu diverifikasi admin.', 409);
    }
    const result = await tx.bundlePurchase.updateMany({
      where: { id: purchase.id, status: { not: BundlePurchaseStatus.PAID } },
      data: { status: BundlePurchaseStatus.PAID, paidAt: new Date() },
    });
    if (result.count === 0) return null;

    await createEntitlementsForPurchaseInTx(
      tx,
      purchase.id,
      purchase.userId,
      snapshot.data.validDays,
      snapshot.data.items,
    );

    outbox.push(
      await createNotificationInTx(tx, {
        userId: purchase.userId,
        type: 'bundle.purchased',
        title: 'Pembayaran paket berhasil',
        body: `Paket ${snapshot.data.name} aktif dan kuota unduhan telah ditambahkan.`,
      }),
    );

    return tx.bundlePurchase.findUnique({ where: { id: purchase.id } });
  });

  if (outbox.length > 0) await publishNotifications(outbox);
  return updated;
}

export async function findActiveEntitlementForProduct(
  tx: Prisma.TransactionClient,
  userId: string,
  productId: string,
) {
  const now = new Date();
  const candidates = await tx.bundleEntitlement.findMany({
    where: {
      userId,
      productId,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
  });
  return candidates.find((c) => c.quotaUsed < c.quotaTotal) ?? null;
}

export async function consumeBundleEntitlementInTx(
  tx: Prisma.TransactionClient,
  entitlementId: string,
): Promise<boolean> {
  const ent = await tx.bundleEntitlement.findUnique({ where: { id: entitlementId } });
  if (!ent || ent.quotaUsed >= ent.quotaTotal) return false;
  const updated = await tx.bundleEntitlement.updateMany({
    where: { id: entitlementId, quotaUsed: { lt: ent.quotaTotal } },
    data: { quotaUsed: { increment: 1 } },
  });
  return updated.count > 0;
}

export async function refundBundleEntitlementInTx(
  tx: Prisma.TransactionClient,
  entitlementId: string,
) {
  await tx.bundleEntitlement.updateMany({
    where: { id: entitlementId, quotaUsed: { gt: 0 } },
    data: { quotaUsed: { decrement: 1 } },
  });
}
