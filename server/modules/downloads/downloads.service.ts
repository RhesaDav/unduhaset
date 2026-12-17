import { Prisma, type Notification, type PromoType } from '@prisma/client';
import { prisma } from '@server/lib/prisma';
import {
  consumeBundleEntitlementInTx,
  findActiveEntitlementForProduct,
  refundBundleEntitlementInTx,
} from '@server/modules/bundles/bundles.service';
import {
  createProviderOrder,
  getProviderTask,
  getStockInfo,
  ProviderRequestError,
} from '@server/lib/downloadProvider';
import { AppError } from '@server/utils/AppError';
import { getDownloadSource } from './downloadSources';
import {
  createNotificationInTx,
  notifySafely,
  publishNotifications,
} from '@server/modules/notifications/notifications.service';
import {
  getClaimedDownloadPromosForProducts,
  resolveDownloadDiscount,
} from '@server/modules/promos/promos.service';
import { classifyProviderTask } from './providerOrderStatus';
import type { CreateOrderInput, CreateQuoteInput, OrderQueryInput } from './downloads.schema';

const QUOTE_LIFETIME_MS = 10 * 60 * 1000;

/**
 * Resolve the admin Product that prices a provider option.
 *
 * The provider identifies options by opaque UUIDs, so admins cannot realistically
 * register every one. Matching order:
 *   1. Exact providerId === option.productId (granular per-product pricing)
 *   2. providerId === `${source}:stable` for premium/stable variants
 *   3. providerId === source (e.g. "freepik") as the source-level default
 * Stable options never fall back to the base source price: the provider cost is
 * significantly higher, so they require an explicit price.
 */
async function findProductForOption(productId: string, source: string, stable: boolean) {
  const candidates = stable ? [productId, `${source}:stable`] : [productId, source];
  const products = await prisma.product.findMany({
    where: { providerId: { in: candidates } },
  });
  const byProviderId = new Map(products.map((product) => [product.providerId, product]));
  for (const candidate of candidates) {
    const product = byProviderId.get(candidate);
    if (product) return product;
  }
  return null;
}

function hideProviderCost<T extends { providerCharge: unknown }>(order: T) {
  const { providerCharge: _providerCharge, ...customerOrder } = order;
  return customerOrder;
}

async function loadProductsForOptions(
  source: string,
  options: Array<{ productId: string; stable: boolean }>,
) {
  const candidateIds = options.flatMap((option) =>
    option.stable ? [option.productId, `${source}:stable`] : [option.productId, source],
  );
  return prisma.product.findMany({
    where: { providerId: { in: [...new Set(candidateIds)] } },
  });
}

function buildProductResolver<T extends { providerId: string }>(products: T[], source: string) {
  const byProviderId = new Map(products.map((product) => [product.providerId, product]));
  return (option: { productId: string; stable: boolean }) => {
    const candidates = option.stable
      ? [option.productId, `${source}:stable`]
      : [option.productId, source];
    for (const candidate of candidates) {
      const product = byProviderId.get(candidate);
      if (product) return product;
    }
    return null;
  };
}

type QuoteWithOptions = Prisma.DownloadQuoteGetPayload<{ include: { options: true } }>;

interface AppliedDownloadPromo {
  productId: string;
  code: string;
  type: PromoType;
  value: number;
  remainingUses: number;
}

/**
 * Shape a persisted quote for the API. Discounts come from promos the member
 * already claimed on their account, so no code is needed at checkout.
 */
function serializeQuote(
  quote: QuoteWithOptions,
  resolveProduct: (option: { productId: string; stable: boolean }) => { id: string } | null,
  appliedPromos: Map<string, AppliedDownloadPromo> = new Map(),
) {
  return {
    id: quote.id,
    url: quote.url,
    source: quote.source,
    title: quote.title,
    thumbnail: quote.thumbnail,
    expiresAt: quote.expiresAt,
    options: quote.options.map((option) => {
      const product = resolveProduct({ productId: option.productId, stable: option.stable });
      const baseCredits = option.priceCredits;
      const promoForOption = product?.id ? (appliedPromos.get(product.id) ?? null) : null;

      let discountCredits = 0;
      if (promoForOption && baseCredits !== null) {
        discountCredits = resolveDownloadDiscount(promoForOption, baseCredits);
      }
      const finalCredits = baseCredits === null ? null : Math.max(0, baseCredits - discountCredits);
      const finalRupiah =
        finalCredits !== null && option.rupiahPerCredit !== null
          ? finalCredits * option.rupiahPerCredit
          : null;

      return {
        id: option.id,
        productId: option.productId,
        source: option.source,
        description: option.description,
        productName: option.productName ?? option.description,
        priceCredits: finalCredits,
        originalPriceCredits: baseCredits,
        discountCredits,
        promoCode: promoForOption?.code ?? null,
        promoType: promoForOption?.type ?? null,
        promoRemainingUses: promoForOption?.remainingUses ?? null,
        priceRupiah: finalRupiah,
        rupiahPerCredit: option.rupiahPerCredit,
        canOrder: finalCredits !== null && option.rupiahPerCredit !== null,
        selected: option.selected,
      };
    }),
  };
}

export async function createQuote(userId: string, input: CreateQuoteInput) {
  const source = getDownloadSource(input.url);
  const info = await getStockInfo(input.url);
  if (!info.options.length)
    throw new AppError('No downloadable options were returned for this asset.', 404);

  const uniqueOptions = [
    ...new Map(info.options.map((option) => [option.productId, option])).values(),
  ];
  const resolveProduct = buildProductResolver(
    await loadProductsForOptions(
      source,
      uniqueOptions.map((option) => ({
        productId: option.productId,
        stable: option.stable ?? false,
      })),
    ),
    source,
  );
  const creditSetting = await prisma.creditSetting.findUnique({ where: { id: 'default' } });
  const rupiahPerCredit = creditSetting?.rupiahPerCredit ?? null;

  const quote = await prisma.downloadQuote.create({
    data: {
      userId,
      url: input.url,
      source,
      title: info.title,
      thumbnail: info.thumbnail,
      expiresAt: new Date(Date.now() + QUOTE_LIFETIME_MS),
      options: {
        create: uniqueOptions.map((option) => {
          const product = resolveProduct({
            productId: option.productId,
            stable: option.stable ?? false,
          });
          const providerCharge = Number(option.chargePrice);
          const priceCredits = product?.isActive ? product.priceCredits : null;
          const priceRupiah =
            priceCredits !== null && rupiahPerCredit !== null
              ? priceCredits * rupiahPerCredit
              : null;
          return {
            productId: option.productId,
            source,
            description: option.description,
            providerCharge,
            productName: product?.name ?? null,
            priceCredits,
            priceRupiah,
            rupiahPerCredit,
            productUpdatedAt: product?.updatedAt ?? null,
            selected: option.selected,
            stable: option.stable ?? false,
          };
        }),
      },
    },
    include: { options: true },
  });

  const claimed = await getClaimedDownloadPromosForProducts(
    userId,
    quote.options
      .map((option) => resolveProduct({ productId: option.productId, stable: option.stable })?.id)
      .filter((id): id is string => Boolean(id)),
  );
  const appliedPromos = new Map<string, AppliedDownloadPromo>();
  for (const [productId, entry] of claimed) {
    appliedPromos.set(productId, {
      productId,
      code: entry.promo.code,
      type: entry.promo.type,
      value: entry.promo.value,
      remainingUses: entry.remainingUses,
    });
  }

  return serializeQuote(quote, resolveProduct, appliedPromos);
}

export async function refundOrderInTransaction(
  tx: Prisma.TransactionClient,
  orderId: string,
  userId: string,
  amount: number,
  note: string,
) {
  const existingRefund = await tx.walletTransaction.findUnique({
    where: {
      userId_downloadOrderId_type: { userId, downloadOrderId: orderId, type: 'refund' },
    },
  });
  if (existingRefund) return false;

  // A refunded download should not consume promo quota or bundle quota.
  await tx.promoRedemption.deleteMany({ where: { downloadOrderId: orderId } });
  const order = await tx.downloadOrder.findUnique({
    where: { id: orderId },
    select: { bundleEntitlementId: true },
  });
  if (order?.bundleEntitlementId) {
    await refundBundleEntitlementInTx(tx, order.bundleEntitlementId);
    await tx.downloadOrder.update({
      where: { id: orderId },
      data: { bundleEntitlementId: null },
    });
  }

  if (amount <= 0) return true;

  const wallet = await tx.wallet.update({
    where: { userId },
    data: { balance: { increment: amount } },
  });
  await tx.walletTransaction.create({
    data: {
      userId,
      downloadOrderId: orderId,
      type: 'refund',
      amount,
      balanceAfter: wallet.balance,
      note,
    },
  });
  return true;
}

async function refundOrder(orderId: string, userId: string, amount: number, note: string) {
  await prisma.$transaction((tx) => refundOrderInTransaction(tx, orderId, userId, amount, note));
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  const previousOrder = await prisma.downloadOrder.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (previousOrder) {
    if (previousOrder.userId !== userId) throw new AppError('Invalid idempotency key.', 409);
    return hideProviderCost(previousOrder);
  }

  const quote = await prisma.downloadQuote.findFirst({
    where: { id: input.quoteId, userId },
    include: { options: true },
  });
  if (!quote) throw new AppError('Quote not found.', 404);
  if (quote.expiresAt <= new Date()) throw new AppError('Quote expired. Check the URL again.', 409);

  const quoteOption = quote.options.find((option) => option.id === input.quoteOptionId);
  if (!quoteOption) throw new AppError('Selected quote option was not found.', 404);
  if (
    quoteOption.priceCredits === null ||
    quoteOption.priceRupiah === null ||
    quoteOption.rupiahPerCredit === null ||
    !quoteOption.productUpdatedAt
  ) {
    throw new AppError('Produk atau nilai rupiah per kredit belum diatur admin.', 409);
  }

  const currentInfo = await getStockInfo(quote.url);
  const currentOption = currentInfo.options.find(
    (option) => option.productId === quoteOption.productId,
  );
  if (!currentOption)
    throw new AppError('This product option is no longer available. Check the URL again.', 409);
  if (Math.abs(Number(currentOption.chargePrice) - Number(quoteOption.providerCharge)) > 0.0001) {
    throw new AppError('Provider price changed. Check the URL again to get the latest price.', 409);
  }

  const product = await findProductForOption(
    quoteOption.productId,
    quoteOption.source,
    quoteOption.stable,
  );
  const creditSetting = await prisma.creditSetting.findUnique({ where: { id: 'default' } });
  if (
    !product ||
    !product.isActive ||
    product.updatedAt.getTime() !== quoteOption.productUpdatedAt.getTime() ||
    product.priceCredits !== quoteOption.priceCredits ||
    !creditSetting?.rupiahPerCredit ||
    creditSetting.rupiahPerCredit !== quoteOption.rupiahPerCredit ||
    product.priceCredits * creditSetting.rupiahPerCredit !== quoteOption.priceRupiah
  ) {
    throw new AppError(
      'Harga produk atau nilai kredit berubah. Periksa tautan lagi sebelum memesan.',
      409,
    );
  }

  const order = await prisma.$transaction(async (tx) => {
    const basePrice = quoteOption.priceCredits!;
    const claimed = await getClaimedDownloadPromosForProducts(userId, [product.id], tx);
    const applied = claimed.get(product.id) ?? null;
    const discountCredits = applied ? resolveDownloadDiscount(applied.promo, basePrice) : 0;
    let chargedCredits = Math.max(0, basePrice - discountCredits);
    let usedBundleEntitlementId: string | null = null;

    if (discountCredits === 0) {
      const entitlement = await findActiveEntitlementForProduct(tx, userId, product.id);
      if (entitlement && (await consumeBundleEntitlementInTx(tx, entitlement.id))) {
        chargedCredits = 0;
        usedBundleEntitlementId = entitlement.id;
      }
    }

    const wallet = await tx.wallet.findUnique({ where: { userId } });
    if (chargedCredits > 0) {
      if (!wallet) throw new AppError('Wallet not found. Run database migrations and seed.', 404);
      if (wallet.balance < chargedCredits) {
        throw new AppError('Not enough credits in your wallet.', 402);
      }
    }

    const created = await tx.downloadOrder.create({
      data: {
        userId,
        quoteId: quote.id,
        quoteOptionId: quoteOption.id,
        idempotencyKey: input.idempotencyKey,
        url: quote.url,
        source: quote.source,
        title: quote.title,
        thumbnail: quote.thumbnail,
        productId: quoteOption.productId,
        optionDescription: quoteOption.description,
        providerCharge: quoteOption.providerCharge,
        priceCredits: chargedCredits,
        discountCredits,
        promoCodeId: discountCredits > 0 ? (applied?.promo.id ?? null) : null,
        bundleEntitlementId: usedBundleEntitlementId,
        priceRupiah: chargedCredits * (quoteOption.rupiahPerCredit ?? 0),
        rupiahPerCredit: quoteOption.rupiahPerCredit,
      },
    });

    if (applied && discountCredits > 0) {
      await tx.promoRedemption.create({
        data: {
          promoCodeId: applied.promo.id,
          userId,
          downloadOrderId: created.id,
          discountAmount: discountCredits,
        },
      });
    }

    if (chargedCredits > 0) {
      const debit = await tx.wallet.updateMany({
        where: { userId, balance: { gte: chargedCredits } },
        data: { balance: { decrement: chargedCredits } },
      });
      if (debit.count !== 1) throw new AppError('Not enough credits in your wallet.', 402);
      const updatedWallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
      await tx.walletTransaction.create({
        data: {
          userId,
          downloadOrderId: created.id,
          type: 'download',
          amount: -chargedCredits,
          balanceAfter: updatedWallet.balance,
          note: `Unduhan ${quote.source}: ${quote.title}`,
        },
      });
    }
    return created;
  });

  let providerOrder: { taskId: string; isDuplicated: boolean };
  try {
    providerOrder = await createProviderOrder({ url: quote.url, productId: quoteOption.productId });
  } catch (error) {
    if (error instanceof ProviderRequestError && error.uncertain) {
      await prisma.downloadOrder.update({
        where: { id: order.id },
        data: { status: 'needs_review', failureMessage: 'Provider response was inconclusive.' },
      });
      await notifySafely({
        userId,
        type: 'download.needs_review',
        title: 'Unduhan sedang ditinjau',
        body: `Status unduhan "${quote.title}" belum pasti. Tim kami akan meninjaunya.`,
        data: { orderId: order.id },
      });
      throw new AppError(
        'Order status is being reviewed. Check your download history before retrying.',
        502,
      );
    }

    const message = error instanceof Error ? error.message : 'Provider rejected the order.';
    await refundOrder(
      order.id,
      userId,
      order.priceCredits,
      'Refund after rejected provider order.',
    );
    await prisma.downloadOrder.update({
      where: { id: order.id },
      data: { status: 'failed', failureMessage: message },
    });
    await notifySafely({
      userId,
      type: 'download.refunded',
      title: 'Kredit dikembalikan',
      body: `Unduhan "${quote.title}" gagal. ${
        order.priceCredits > 0
          ? `${order.priceCredits} kredit telah dikembalikan ke dompet Anda.`
          : 'Promo tidak terpakai dan bisa digunakan lagi.'
      }`,
      data: { orderId: order.id, credits: order.priceCredits },
    });
    throw new AppError('The download provider rejected this order. Credits were returned.', 502);
  }

  const updatedOrder = await prisma.downloadOrder.update({
    where: { id: order.id },
    data: {
      providerTaskId: providerOrder.taskId,
      isDuplicated: providerOrder.isDuplicated,
      status: 'processing',
    },
  });

  if (providerOrder.isDuplicated) {
    await refundOrder(
      order.id,
      userId,
      order.priceCredits,
      'Duplicate provider task; credits returned.',
    );
    await notifySafely({
      userId,
      type: 'download.refunded',
      title: 'Unduhan duplikat',
      body: `Aset "${quote.title}" sudah pernah diproses. ${
        order.priceCredits > 0
          ? `${order.priceCredits} kredit telah dikembalikan.`
          : 'Promo tidak terpakai.'
      }`,
      data: { orderId: order.id, credits: order.priceCredits },
    });
  }
  return hideProviderCost(updatedOrder);
}

export async function refreshOrder(userId: string, id: string) {
  const order = await prisma.downloadOrder.findFirst({ where: { id, userId } });
  if (!order) throw new AppError('Download order not found.', 404);
  if (!order.providerTaskId || order.status === 'ready' || order.status === 'failed') {
    return hideProviderCost(order);
  }

  const task = await getProviderTask(order.providerTaskId);
  const output = task.output?.filter((file) => {
    try {
      return new URL(file.url).protocol === 'https:';
    } catch {
      return false;
    }
  });
  const safeOutput = output?.length ? output : null;
  const decision = classifyProviderTask(task.status, Boolean(safeOutput));

  const updated = await (async () => {
    const outbox: Notification[] = [];
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.downloadOrder.findUniqueOrThrow({ where: { id } });
      if (current.status === 'ready' || current.status === 'failed') return current;

      // Never downgrade an order an admin is already reviewing back to "processing".
      const nextStatus =
        current.status === 'needs_review' && decision.status === 'processing'
          ? 'needs_review'
          : decision.status;

      const transitioned = await tx.downloadOrder.updateMany({
        where: { id, status: { in: ['submitting', 'processing', 'needs_review'] } },
        data: {
          providerStatus: task.status ?? null,
          status: nextStatus,
          failureMessage: decision.failureMessage,
          ...(nextStatus === 'ready' && safeOutput
            ? { output: safeOutput, failureMessage: null }
            : {}),
          ...(task.title ? { title: task.title } : {}),
          ...(task.thumbnail !== undefined ? { thumbnail: task.thumbnail } : {}),
        },
      });

      if (transitioned.count > 0) {
        if (decision.refund) {
          await refundOrderInTransaction(
            tx,
            id,
            userId,
            order.priceCredits,
            'Refund after the provider failed this order.',
          );
          outbox.push(
            await createNotificationInTx(tx, {
              userId,
              type: 'download.refunded',
              title: 'Kredit dikembalikan',
              body: `Unduhan "${current.title}" gagal. ${
                order.priceCredits > 0
                  ? `${order.priceCredits} kredit telah dikembalikan ke dompet Anda.`
                  : 'Promo tidak terpakai dan bisa digunakan lagi.'
              }`,
              data: { orderId: id, credits: order.priceCredits },
            }),
          );
        } else if (nextStatus === 'ready') {
          outbox.push(
            await createNotificationInTx(tx, {
              userId,
              type: 'download.ready',
              title: 'Unduhan siap',
              body: `Aset "${current.title}" sudah selesai dan siap diunduh.`,
              data: { orderId: id },
            }),
          );
        } else if (nextStatus === 'needs_review') {
          outbox.push(
            await createNotificationInTx(tx, {
              userId,
              type: 'download.needs_review',
              title: 'Unduhan sedang ditinjau',
              body: `Status unduhan "${current.title}" belum pasti. Tim kami akan meninjaunya.`,
              data: { orderId: id },
            }),
          );
        }
      }

      return tx.downloadOrder.findUniqueOrThrow({ where: { id } });
    });

    publishNotifications(outbox);
    return result;
  })();
  return hideProviderCost(updated);
}

export async function listDownloadSources() {
  const products = await prisma.product.findMany({
    where: { isActive: true, category: { name: 'Source default' } },
    orderBy: { name: 'asc' },
    select: { providerId: true, name: true },
  });
  return products.filter((product) => !product.providerId.includes(':'));
}

export async function listOrders(userId: string, query: OrderQueryInput) {
  const { page, limit, search, status, sortBy, sortDir } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.DownloadOrderWhereInput = {
    userId,
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { source: { contains: search, mode: 'insensitive' } },
            { optionDescription: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.downloadOrder.findMany({
      where,
      orderBy:
        sortBy === 'priceCredits'
          ? [{ priceCredits: sortDir }, { createdAt: 'desc' }, { id: 'asc' }]
          : [{ createdAt: sortDir }, { id: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.downloadOrder.count({ where }),
  ]);

  return {
    orders: orders.map(hideProviderCost),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
