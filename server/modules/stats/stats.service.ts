import { prisma } from '@server/lib/prisma';

export async function getOverviewStats(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { role: { select: { name: true } } },
  });
  const role = user.role.name;

  const wallet = await prisma.wallet.findUnique({ where: { userId } });

  const [totalDownloads, spendAgg, topupAgg, referralCount] = await Promise.all([
    prisma.downloadOrder.count({ where: { userId } }),
    prisma.walletTransaction.aggregate({
      where: { userId, amount: { lt: 0 } },
      _sum: { amount: true },
    }),
    prisma.walletTransaction.aggregate({
      where: { userId, type: 'qris_topup' },
      _sum: { amount: true },
    }),
    prisma.user.count({ where: { referredByUserId: userId } }),
  ]);

  const stats: Record<string, number | string | null> = {
    role,
    balance: wallet?.balance ?? 0,
    totalDownloads,
    creditsSpent: Math.abs(spendAgg._sum.amount ?? 0),
    creditsToppedUp: topupAgg._sum.amount ?? 0,
    referralCount,
  };

  if (role === 'merchant') {
    const [commissions, referralRewards] = await Promise.all([
      prisma.partnerCommission.aggregate({
        where: { partnerUserId: userId },
        _sum: { commissionCredits: true },
        _count: true,
      }),
      prisma.referralReward.aggregate({
        where: { referrerUserId: userId },
        _sum: { referrerCredits: true },
      }),
    ]);
    stats.partnerCommissionCount = commissions._count;
    stats.partnerCommissionCredits = commissions._sum.commissionCredits ?? 0;
    stats.referralCreditsEarned = referralRewards._sum.referrerCredits ?? 0;
  }

  if (role === 'admin') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [totalUsers, revenue, orders, pendingTopups, activePromos, claimsToday] =
      await Promise.all([
        prisma.user.count(),
        prisma.topupTransaction.aggregate({
          where: { status: 'PAID' },
          _sum: { amount: true },
          _count: true,
        }),
        prisma.downloadOrder.count(),
        prisma.topupTransaction.count({ where: { status: 'PENDING' } }),
        prisma.promoCode.count({
          where: {
            isActive: true,
            AND: [
              { OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] },
              { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
            ],
          },
        }),
        prisma.dailyClaim.count({ where: { createdAt: { gte: today } } }),
      ]);
    stats.totalUsers = totalUsers;
    stats.totalRevenue = revenue._sum.amount ?? 0;
    stats.paidTopups = revenue._count;
    stats.totalOrders = orders;
    stats.pendingTopups = pendingTopups;
    stats.activePromos = activePromos;
    stats.claimsToday = claimsToday;
  }

  return stats;
}
