import { TopupStatus } from '@prisma/client';
import { prisma } from '@server/lib/prisma';

export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

function getStartDate(range: AnalyticsRange): Date | undefined {
  if (range === 'all') return undefined;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(0, 0, 0, 0);
  return date;
}

export async function getAdminAnalytics(range: AnalyticsRange) {
  const startDate = getStartDate(range);
  const dateFilter = startDate ? { gte: startDate } : undefined;

  const [
    paidTopups,
    pendingTopupsCount,
    expiredOrCancelledCount,
    readyOrders,
    topupTransactions,
    partnerCommissions,
    newUsersCount,
    payingUsersGroup,
    topSourcesRaw,
  ] = await Promise.all([
    prisma.topupTransaction.aggregate({
      where: {
        status: TopupStatus.PAID,
        ...(dateFilter ? { paidAt: dateFilter } : {}),
      },
      _sum: { amount: true, totalAmount: true },
      _count: { id: true },
    }),
    prisma.topupTransaction.count({
      where: {
        status: TopupStatus.PENDING,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
    }),
    prisma.topupTransaction.count({
      where: {
        status: { in: [TopupStatus.EXPIRED, TopupStatus.CANCELLED] },
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
    }),
    prisma.downloadOrder.aggregate({
      where: {
        status: 'ready',
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _sum: { priceCredits: true, priceRupiah: true },
      _count: { id: true },
    }),
    prisma.topupTransaction.findMany({
      where: {
        status: TopupStatus.PAID,
        ...(dateFilter ? { paidAt: dateFilter } : {}),
      },
      select: { amount: true, paidAt: true, createdAt: true },
      orderBy: { paidAt: 'asc' },
    }),
    prisma.partnerCommission.aggregate({
      where: dateFilter ? { createdAt: dateFilter } : undefined,
      _sum: { commissionCredits: true },
      _count: { id: true },
    }),
    prisma.user.count({
      where: dateFilter ? { createdAt: dateFilter } : undefined,
    }),
    prisma.topupTransaction.groupBy({
      by: ['userId'],
      where: {
        status: TopupStatus.PAID,
        ...(dateFilter ? { paidAt: dateFilter } : {}),
      },
    }),
    prisma.downloadOrder.groupBy({
      by: ['source'],
      where: {
        status: 'ready',
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _sum: { priceCredits: true },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 6,
    }),
  ]);

  const qrisRevenue = paidTopups._sum.amount ?? 0;
  const paidCount = paidTopups._count.id;
  const totalAttempts = paidCount + pendingTopupsCount + expiredOrCancelledCount;
  const conversionRate = totalAttempts > 0 ? Math.round((paidCount / totalAttempts) * 100) : 0;
  const averageTopup = paidCount > 0 ? Math.round(qrisRevenue / paidCount) : 0;

  // Group daily revenue
  const dailyMap = new Map<string, { date: string; amount: number; count: number }>();
  for (const item of topupTransactions) {
    const dt = item.paidAt ?? item.createdAt;
    const key = dt.toISOString().slice(0, 10);
    const existing = dailyMap.get(key) ?? { date: key, amount: 0, count: 0 };
    existing.amount += item.amount;
    existing.count += 1;
    dailyMap.set(key, existing);
  }

  return {
    scope: 'admin' as const,
    range,
    summary: {
      qrisRevenue,
      paidTopupCount: paidCount,
      pendingTopupCount: pendingTopupsCount,
      averageTopup,
      conversionRate,
      creditsUsed: readyOrders._sum.priceCredits ?? 0,
      ordersCount: readyOrders._count.id,
      partnerCommissionCredits: partnerCommissions._sum.commissionCredits ?? 0,
      newUsersCount,
      payingUsersCount: payingUsersGroup.length,
    },
    dailyRevenue: Array.from(dailyMap.values()).slice(-14),
    topSources: topSourcesRaw.map((s) => ({
      source: s.source,
      ordersCount: s._count.id,
      creditsUsed: s._sum.priceCredits ?? 0,
    })),
  };
}

export async function getMerchantAnalytics(userId: string, range: AnalyticsRange) {
  const startDate = getStartDate(range);
  const dateFilter = startDate ? { gte: startDate } : undefined;

  const [referralsCount, commissions, commissionList] = await Promise.all([
    prisma.user.count({
      where: {
        referredByUserId: userId,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
    }),
    prisma.partnerCommission.aggregate({
      where: {
        partnerUserId: userId,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      _sum: { commissionCredits: true },
      _count: true,
    }),
    prisma.partnerCommission.findMany({
      where: {
        partnerUserId: userId,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
      select: { commissionCredits: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  const dailyMap = new Map<string, { date: string; amount: number; count: number }>();
  for (const item of commissionList) {
    const key = item.createdAt.toISOString().slice(0, 10);
    const existing = dailyMap.get(key) ?? { date: key, amount: 0, count: 0 };
    existing.amount += item.commissionCredits;
    existing.count += 1;
    dailyMap.set(key, existing);
  }

  return {
    scope: 'merchant' as const,
    range,
    summary: {
      qrisRevenue: 0,
      paidTopupCount: 0,
      pendingTopupCount: 0,
      averageTopup: 0,
      conversionRate: 0,
      creditsUsed: 0,
      ordersCount: commissions._count,
      partnerCommissionCredits: commissions._sum?.commissionCredits ?? 0,
      newUsersCount: referralsCount,
      payingUsersCount: commissions._count,
    },
    dailyRevenue: Array.from(dailyMap.values()).slice(-14),
    topSources: [],
  };
}
