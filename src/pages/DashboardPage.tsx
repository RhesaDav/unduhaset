import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowUpRight,
  CalendarCheck,
  CircleDollarSign,
  CircleHelp,
  Clock3,
  Coins,
  Download,
  Gift,
  Handshake,
  History,
  Package,
  Sparkles,
  TicketPercent,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DailyRewardBanner } from '@/components/rewards/DailyRewardBanner';
import { BalanceCard } from '@/components/wallet/BalanceCard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { StatCard } from '@/components/ui/stat-card';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { staggerContainer, staggerItem } from '@/lib/motion';
import type { ApiResponse, OverviewStats, WalletData } from '@/types/api';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function DashboardPage() {
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const walletQuery = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get<ApiResponse<WalletData>>('/wallet/me')).data.data,
  });
  const statsQuery = useQuery({
    queryKey: ['overview-stats'],
    queryFn: async () =>
      (await api.get<ApiResponse<OverviewStats>>('/stats/overview')).data.data,
  });

  const balance = walletQuery.data?.balance;
  const transactions = walletQuery.data?.transactions.slice(0, 5) ?? [];
  const firstName = user?.name?.split(' ')[0] ?? 'Kreator';

  const stats = statsQuery.data;
  const fmt = (value: number) => value.toLocaleString('id-ID');
  interface StatItem {
    label: string;
    value: string;
    hint?: string;
    icon: LucideIcon;
    tone: 'default' | 'primary' | 'success' | 'warning' | 'error';
  }
  const statCards: StatItem[] = [];
  if (stats) {
    if (stats.role === 'admin') {
      statCards.push(
        { label: 'Pengguna', value: fmt(stats.totalUsers ?? 0), hint: 'Total akun terdaftar', icon: Users, tone: 'primary' },
        { label: 'Pendapatan top up', value: formatRupiah(stats.totalRevenue ?? 0), hint: `${fmt(stats.paidTopups ?? 0)} transaksi lunas`, icon: CircleDollarSign, tone: 'success' },
        { label: 'Pesanan unduhan', value: fmt(stats.totalOrders ?? 0), hint: 'Semua waktu', icon: Package, tone: 'default' },
        { label: 'Tagihan pending', value: fmt(stats.pendingTopups ?? 0), hint: 'Menunggu pembayaran', icon: Clock3, tone: 'warning' },
        { label: 'Promo aktif', value: fmt(stats.activePromos ?? 0), hint: 'Kode promo berjalan', icon: TicketPercent, tone: 'default' },
        { label: 'Klaim hari ini', value: fmt(stats.claimsToday ?? 0), hint: 'Hadiah harian diklaim', icon: CalendarCheck, tone: 'default' },
      );
    } else if (stats.role === 'merchant') {
      statCards.push(
        { label: 'Unduhan saya', value: fmt(stats.totalDownloads), hint: 'Total pesanan selesai', icon: Package, tone: 'primary' },
        { label: 'Kredit terpakai', value: fmt(stats.creditsSpent), hint: 'Untuk pembelian aset', icon: Coins, tone: 'default' },
        { label: 'Total top up', value: fmt(stats.creditsToppedUp), hint: 'Kredit dari QRIS', icon: Wallet, tone: 'success' },
        { label: 'Komisi partner', value: fmt(stats.partnerCommissionCredits ?? 0), hint: `${fmt(stats.partnerCommissionCount ?? 0)} transaksi`, icon: Handshake, tone: 'warning' },
        { label: 'Bonus referral', value: fmt(stats.referralCreditsEarned ?? 0), hint: 'Dari referral berhasil', icon: Gift, tone: 'success' },
        { label: 'Referral', value: fmt(stats.referralCount), hint: 'Pengguna diundang', icon: Users, tone: 'default' },
      );
    } else {
      statCards.push(
        { label: 'Unduhan saya', value: fmt(stats.totalDownloads), hint: 'Total pesanan', icon: Package, tone: 'primary' },
        { label: 'Kredit terpakai', value: fmt(stats.creditsSpent), hint: 'Untuk pembelian aset', icon: Coins, tone: 'default' },
        { label: 'Total top up', value: fmt(stats.creditsToppedUp), hint: 'Kredit dari QRIS', icon: Wallet, tone: 'success' },
        { label: 'Saldo', value: fmt(stats.balance), hint: 'Kredit tersedia', icon: CircleDollarSign, tone: 'primary' },
      );
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Beranda"
        title={`Halo, ${firstName} ✨`}
        description="Marketplace aset digital kamu. Kelola kredit, unduh aset, dan nikmati benefit."
        actions={
          <>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/history">
                <History className="h-4 w-4" />
                Riwayat
              </Link>
            </Button>
            <Button asChild className="rounded-full">
              <Link to="/download">
                <Download className="h-4 w-4" />
                Unduh Aset
              </Link>
            </Button>
          </>
        }
      />

      <DailyRewardBanner />

      {statsQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : statCards.length > 0 ? (
        <div
          className={cn(
            'grid grid-cols-2 gap-4',
            statCards.length <= 4
              ? 'sm:grid-cols-2 lg:grid-cols-4'
              : 'sm:grid-cols-3 xl:grid-cols-6',
          )}
        >
          {statCards.map((card) => (
            <StatCard
              key={card.label}
              label={card.label}
              value={card.value}
              hint={card.hint}
              icon={<card.icon className="h-5 w-5" />}
              tone={card.tone}
            />
          ))}
        </div>
      ) : null}

      <motion.div
        variants={staggerContainer}
        initial={reduceMotion ? false : 'hidden'}
        animate="show"
        className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-12"
      >
        {/* Recent activity */}
        <motion.div variants={staggerItem} className="sm:col-span-2 lg:col-span-8">
          <Card className="h-full p-6 rounded-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">Aktivitas terbaru</h3>
                <p className="text-sm text-muted-foreground">Mutasi saldo kredit terakhir.</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/wallet">Lihat semua</Link>
              </Button>
            </div>

            <div className="mt-4">
              {walletQuery.isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-14 rounded-xl" />
                  ))}
                </div>
              ) : transactions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
                  <p className="text-sm font-medium text-foreground">Belum ada aktivitas</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Transaksi top up, hadiah harian, dan promo akan muncul di sini.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/70">
                  {transactions.map((transaction) => {
                    const positive = transaction.amount >= 0;
                    return (
                      <li
                        key={transaction.id}
                        className="flex items-center gap-4 py-3 first:pt-0 last:pb-0"
                      >
                        <span
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                            positive
                              ? 'bg-success-soft text-success-text'
                              : 'bg-primary-soft text-primary-soft-foreground',
                          )}
                        >
                          {positive ? (
                            <Coins className="h-5 w-5" />
                          ) : (
                            <ArrowDownToLine className="h-5 w-5" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium capitalize text-foreground">
                            {transaction.note || transaction.type.replace(/_/g, ' ')}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {formatDate(transaction.createdAt)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p
                            className={cn(
                              'text-sm font-semibold tabular-nums',
                              positive ? 'text-success-text' : 'text-foreground',
                            )}
                          >
                            {positive ? '+' : '−'}
                            {Math.abs(transaction.amount).toLocaleString('id-ID')}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            sisa {transaction.balanceAfter.toLocaleString('id-ID')}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>
        </motion.div>

        {/* Balance + quick actions */}
        <motion.div variants={staggerItem} className="space-y-4 sm:col-span-2 lg:col-span-4">
          <Link
            to="/wallet"
            className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <div className="transition-transform duration-300 group-hover:-translate-y-1">
              <BalanceCard
                balance={balance}
                rupiahPerCredit={walletQuery.data?.rupiahPerCredit}
                loading={walletQuery.isLoading}
              />
            </div>
          </Link>

          <Card className="flex flex-col p-3 rounded-2xl">
            <p className="px-3 pb-2 pt-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Aksi cepat
            </p>
            {[
              {
                to: '/download',
                icon: Download,
                label: 'Unduh aset',
                hint: 'Cek harga & pesan',
              },
              {
                to: '/wallet',
                icon: Coins,
                label: 'Isi saldo kredit',
                hint: 'Top up via QRIS',
              },
              {
                to: '/referrals',
                icon: Sparkles,
                label: 'Program referral',
                hint: 'Ajak teman, dapat bonus',
              },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-accent"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">{action.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {action.hint}
                    </span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              );
            })}
          </Card>
        </motion.div>

        {/* Help */}
        <motion.div variants={staggerItem} className="sm:col-span-2 lg:col-span-4">
          <Card className="flex h-full flex-col justify-between gap-4 bg-gradient-to-br from-primary-soft/50 to-secondary-soft/50 p-6 rounded-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-muted-foreground ring-1 ring-border">
                <CircleHelp className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Unduhan sedang diproses?</h3>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">
                  Pantau status pesanan dan ambil file dari riwayat unduhan.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="w-full rounded-full">
              <Link to="/history">
                Buka riwayat
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </Card>
        </motion.div>

        {/* Promo CTA */}
        <motion.div variants={staggerItem} className="sm:col-span-2 lg:col-span-4">
          <Card className="flex h-full flex-col justify-between gap-4 bg-gradient-to-br from-accent-soft/50 to-accent-soft/30 p-6 rounded-2xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-muted-foreground ring-1 ring-border">
                <TicketPercent className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Punya kode promo?</h3>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">
                  Pakai saat top up QRIS untuk diskon atau bonus kredit.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="w-full rounded-full">
              <Link to="/wallet">
                Top up & pakai promo
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </Card>
        </motion.div>

        {/* Download CTA */}
        <motion.div variants={staggerItem} className="sm:col-span-2 lg:col-span-4">
          <Card className="flex h-full flex-col justify-between gap-4 bg-gradient-to-br from-primary to-secondary p-6 rounded-2xl text-white shadow-lg">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white">
                <Download className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">Siap mengunduh?</h3>
                <p className="mt-1 text-sm leading-5 text-white/90">
                  Tempel tautan aset dan dapatkan file dalam hitungan detik.
                </p>
              </div>
            </div>
            <Button asChild size="sm" className="w-full rounded-full bg-white text-primary hover:bg-white/90">
              <Link to="/download">
                Buka unduh aset
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}
