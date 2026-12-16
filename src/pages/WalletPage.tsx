import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Ban, CalendarCheck, Clock3, Coins, Loader2, QrCode, TicketPercent, X } from 'lucide-react';
import { BalanceCard } from '@/components/wallet/BalanceCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { staggerContainer, staggerItem } from '@/lib/motion';
import type {
  ApiResponse,
  DailyRewardClaimResult,
  DailyRewardStatus,
  PromoPreview,
  TopupTransaction,
  WalletData,
} from '@/types/api';

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function formatRupiah(value: number) {
  return `Rp${value.toLocaleString('id-ID')}`;
}

function topupStatusMeta(status: TopupTransaction['status']) {
  switch (status) {
    case 'PAID':
      return { label: 'Lunas', variant: 'success' as const };
    case 'PENDING':
      return { label: 'Menunggu bayar', variant: 'warning' as const };
    case 'EXPIRED':
      return { label: 'Kedaluwarsa', variant: 'secondary' as const };
    default:
      return { label: 'Dibatalkan', variant: 'outline' as const };
  }
}

const TOPUP_PRESET_TARGETS = [10_000, 25_000, 50_000, 100_000, 250_000, 500_000];
// Mirrors MIN_QRIS_AMOUNT in server/modules/promos/promos.service.ts.
const MIN_QRIS_AMOUNT = 10_000;

function buildPresetAmounts(rupiahPerCredit: number | null) {
  if (!rupiahPerCredit) return TOPUP_PRESET_TARGETS;
  const amounts = TOPUP_PRESET_TARGETS.map(
    (target) => Math.ceil(target / rupiahPerCredit) * rupiahPerCredit,
  ).filter((amount) => amount >= 10_000 && amount <= 10_000_000);
  return [...new Set(amounts)];
}

export function WalletPage() {
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const [amount, setAmount] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoPreview | null>(null);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [topupId, setTopupId] = useState<string | null>(null);
  const [topupError, setTopupError] = useState<string | null>(null);
  const [expandedTopupId, setExpandedTopupId] = useState<string | null>(null);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get<ApiResponse<WalletData>>('/wallet/me')).data.data,
  });
  const validatePromo = useMutation({
    mutationFn: async () =>
      (
        await api.post<ApiResponse<PromoPreview>>('/promos/validate', {
          code: promoInput.trim(),
          amount: amountValid ? amountNumber : undefined,
        })
      ).data.data,
    onSuccess: (promo) => {
      setAppliedPromo(promo);
      setPromoMessage(null);
    },
    onError: (error) => {
      setAppliedPromo(null);
      setPromoMessage(getApiErrorMessage(error, 'Kode promo tidak valid.'));
    },
  });
  const createTopup = useMutation({
    mutationFn: async () =>
      (
        await api.post<ApiResponse<TopupTransaction>>('/wallet/topups', {
          amount: Number(amount),
          promoCode: appliedPromo?.code,
        })
      ).data.data,
    onSuccess: (topup) => {
      setTopupId(topup.id);
      setTopupError(null);
      // The code has been consumed by this invoice; clear it so the next top up
      // does not look like it is still applied.
      setAppliedPromo(null);
      setPromoInput('');
      setPromoMessage(null);
    },
    onError: (error) => setTopupError(getApiErrorMessage(error, 'Gagal membuat pembayaran QRIS.')),
  });
  const topupHistoryQuery = useQuery({
    queryKey: ['wallet-topups'],
    queryFn: async () =>
      (await api.get<ApiResponse<TopupTransaction[]>>('/wallet/topups')).data.data,
    refetchInterval: (query) =>
      query.state.data?.some((topup) => topup.status === 'PENDING') ? 10_000 : false,
  });
  const cancelTopup = useMutation({
    mutationFn: async (id: string) =>
      (await api.post<ApiResponse<TopupTransaction>>(`/wallet/topups/${id}/cancel`)).data.data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wallet-topups'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet-topup'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
      ]);
    },
  });
  useEffect(() => {
    if (!topupId && topupHistoryQuery.data?.length) {
      const pendingTopup = topupHistoryQuery.data.find((topup) => topup.status === 'PENDING');
      if (pendingTopup) setTopupId(pendingTopup.id);
    }
  }, [topupHistoryQuery.data, topupId]);
  const topupQuery = useQuery({
    queryKey: ['wallet-topup', topupId],
    queryFn: async () =>
      (await api.get<ApiResponse<TopupTransaction>>(`/wallet/topups/${topupId}`)).data.data,
    enabled: Boolean(topupId),
    refetchInterval: (query) => (query.state.data?.status === 'PENDING' ? 3000 : false),
  });
  const activeTopup = topupQuery.data;
  const rupiahPerCredit = data?.rupiahPerCredit ?? null;
  const presetAmounts = buildPresetAmounts(rupiahPerCredit);
  const amountNumber = Number(amount);
  const amountValid =
    Number.isInteger(amountNumber) &&
    amountNumber >= 10_000 &&
    amountNumber <= 10_000_000 &&
    (!rupiahPerCredit || amountNumber % rupiahPerCredit === 0);
  const estimatedCredits = rupiahPerCredit && amountValid ? amountNumber / rupiahPerCredit : null;
  const promoDiscountPreview =
    appliedPromo?.type === 'PERCENT' && amountValid
      ? Math.floor((amountNumber * appliedPromo.value) / 100)
      : (appliedPromo?.discountAmount ?? 0);
  const promoChargePreview =
    appliedPromo && amountValid ? amountNumber - promoDiscountPreview : null;
  const promoChargeBelowMinimum =
    appliedPromo?.type === 'PERCENT' &&
    amountValid &&
    promoChargePreview !== null &&
    promoChargePreview < MIN_QRIS_AMOUNT;
  const dailyRewardQuery = useQuery({
    queryKey: ['daily-reward-status'],
    queryFn: async () =>
      (await api.get<ApiResponse<DailyRewardStatus>>('/rewards/daily/status')).data.data,
  });
  const dailyReward = dailyRewardQuery.data;
  const claimDailyReward = useMutation({
    mutationFn: async () =>
      (await api.post<ApiResponse<DailyRewardClaimResult>>('/rewards/daily/claim')).data.data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['daily-reward-status'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
      ]);
    },
  });
  useEffect(() => {
    if (activeTopup?.status === 'PAID') {
      void queryClient.invalidateQueries({ queryKey: ['wallet'] });
    }
  }, [activeTopup?.status, queryClient]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dompet"
        title="Dompet kredit"
        description="Pantau saldo, isi ulang via QRIS, dan lihat riwayat pemakaian kredit akunmu."
      />

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard className="lg:col-span-2" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
          {getApiErrorMessage(error, 'Gagal memuat dompet.')}
        </div>
      ) : data ? (
        <motion.div
          variants={staggerContainer}
          initial={reduceMotion ? false : 'hidden'}
          animate="show"
          className="grid gap-4 lg:grid-cols-3"
        >
          <motion.div variants={staggerItem} className="space-y-4">
            <BalanceCard balance={data.balance} rupiahPerCredit={data.rupiahPerCredit} />

            {dailyReward?.isActive && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning-text">
                        <CalendarCheck className="h-4 w-4" />
                      </span>
                      <div>
                        <CardTitle className="text-base">Hadiah harian</CardTitle>
                        <CardDescription className="text-xs">
                          Streak hari ini:{' '}
                          <span className="font-semibold text-foreground">
                            {dailyReward.streak} hari
                          </span>
                        </CardDescription>
                      </div>
                    </div>
                    {dailyReward.streak > 0 && (
                      <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-soft-foreground">
                        {dailyReward.streak}🔥
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {dailyReward.todayClaim ? (
                    <p className="rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success-text">
                      Hadiah hari ini sudah diklaim:{' '}
                      <strong>
                        +{dailyReward.todayClaim.credits.toLocaleString('id-ID')} kredit
                      </strong>
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Klaim{' '}
                        <strong className="text-foreground">
                          +{dailyReward.nextRewardCredits.toLocaleString('id-ID')} kredit
                        </strong>{' '}
                        setiap hari. Setiap {dailyReward.streakCycleDays} hari beruntun dapat bonus{' '}
                        {dailyReward.streakBonusCredits.toLocaleString('id-ID')} kredit.
                      </p>
                      <Button
                        className="w-full"
                        disabled={!dailyReward.canClaim || claimDailyReward.isPending}
                        onClick={() => claimDailyReward.mutate()}
                      >
                        {claimDailyReward.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" /> Mengklaim…
                          </>
                        ) : (
                          <>
                            <CalendarCheck className="h-4 w-4" /> Klaim hadiah
                          </>
                        )}
                      </Button>
                    </>
                  )}
                  {claimDailyReward.isError && (
                    <p className="text-sm text-error-text">
                      {getApiErrorMessage(claimDailyReward.error, 'Gagal mengklaim hadiah.')}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </motion.div>

          <motion.div variants={staggerItem} className="lg:col-span-2">
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Isi saldo kredit</CardTitle>
                <CardDescription>
                  Bayar dengan QRIS dinamis. Kredit masuk otomatis setelah pembayaran terverifikasi.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {presetAmounts.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant={Number(amount) === preset ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => {
                        setAmount(String(preset));
                        setTopupError(null);
                      }}
                    >
                      {formatRupiah(preset)}
                    </Button>
                  ))}
                </div>
                <form
                  className="flex flex-col gap-3 sm:flex-row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (amountValid && !promoChargeBelowMinimum) createTopup.mutate();
                  }}
                >
                  <label className="sr-only" htmlFor="topup-amount">
                    Nominal top up dalam rupiah
                  </label>
                  <Input
                    id="topup-amount"
                    type="number"
                    min={10000}
                    max={10000000}
                    step={rupiahPerCredit ?? 1000}
                    required
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="Atau isi nominal sendiri (min. Rp10.000)"
                  />
                  <Button
                    type="submit"
                    disabled={createTopup.isPending || !amountValid || promoChargeBelowMinimum}
                  >
                    {createTopup.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Membuat QR…
                      </>
                    ) : (
                      <>
                        <QrCode className="h-4 w-4" />
                        Buat QRIS
                      </>
                    )}
                  </Button>
                </form>
                {amount && !amountValid && (
                  <p className="text-sm text-muted-foreground">
                    {rupiahPerCredit
                      ? `Nominal harus minimal Rp10.000, maksimal Rp10.000.000, dan kelipatan ${formatRupiah(rupiahPerCredit)} (harga 1 kredit).`
                      : 'Nominal harus minimal Rp10.000 dan maksimal Rp10.000.000.'}
                  </p>
                )}
                {estimatedCredits !== null && (
                  <p className="text-sm text-muted-foreground">
                    Setara ±{estimatedCredits.toLocaleString('id-ID')} kredit.
                  </p>
                )}
                <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <TicketPercent className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={promoInput}
                        onChange={(event) => {
                          setPromoInput(event.target.value.toUpperCase());
                          setPromoMessage(null);
                        }}
                        placeholder="Kode promo"
                        className="pl-9 font-mono uppercase"
                        maxLength={40}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!promoInput.trim() || validatePromo.isPending}
                      onClick={() => validatePromo.mutate()}
                    >
                      {validatePromo.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        'Pakai'
                      )}
                    </Button>
                  </div>
                  {appliedPromo && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-success-text">
                          {appliedPromo.code} dipakai
                        </p>
                        <p className="truncate text-xs text-success-text/80">
                          {appliedPromo.type === 'PERCENT'
                            ? `Diskon ${appliedPromo.value}% dari nominal top up`
                            : appliedPromo.type === 'FIRST_TOPUP_BONUS'
                              ? `Bonus top up pertama: +${appliedPromo.bonusCredits.toLocaleString('id-ID')} kredit saat pembayaran diterima`
                              : `+${appliedPromo.bonusCredits.toLocaleString('id-ID')} kredit bonus saat pembayaran diterima`}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Hapus kode promo"
                        className="rounded-md p-1 text-success-text/70 transition-colors hover:bg-success-soft hover:text-success-text"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput('');
                        }}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                  {promoMessage && <p className="text-sm text-error-text">{promoMessage}</p>}
                  {appliedPromo?.type === 'PERCENT' && promoChargePreview !== null && (
                    <p className="text-xs text-muted-foreground">
                      Estimasi tagihan QRIS:{' '}
                      <strong className="text-foreground">
                        {formatRupiah(promoChargePreview)}
                      </strong>{' '}
                      (hemat {formatRupiah(promoDiscountPreview)})
                    </p>
                  )}
                  {promoChargeBelowMinimum && (
                    <p className="text-sm text-error-text">
                      Diskon promo membuat tagihan QRIS di bawah minimum{' '}
                      {formatRupiah(MIN_QRIS_AMOUNT)}. Tambah nominal top up atau hapus kode promo.
                    </p>
                  )}
                </div>
                {topupError && <p className="text-sm text-error-text">{topupError}</p>}

                {activeTopup && (
                  <div className="flex flex-col gap-5 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center">
                    {activeTopup.qrImageUrl && activeTopup.status === 'PENDING' && (
                      <img
                        src={activeTopup.qrImageUrl}
                        alt="QRIS untuk pembayaran top up"
                        className="h-48 w-48 self-center rounded-lg border border-border bg-white object-contain p-1"
                      />
                    )}
                    <div className="space-y-2 text-sm">
                      <p className="font-semibold text-foreground">
                        {activeTopup.status === 'PENDING'
                          ? 'Selesaikan pembayaran QRIS'
                          : `Status pembayaran: ${activeTopup.status}`}
                      </p>
                      <p className="text-muted-foreground">
                        Saldo yang diterima:{' '}
                        <strong className="text-foreground">
                          {activeTopup.credits.toLocaleString('id-ID')} kredit
                        </strong>
                      </p>
                      <p className="text-muted-foreground">
                        Nominal top up: Rp{activeTopup.amount.toLocaleString('id-ID')}
                      </p>
                      {activeTopup.promoCode && (
                        <p className="text-muted-foreground">
                          Promo{' '}
                          <strong className="font-mono text-foreground">
                            {activeTopup.promoCode.code}
                          </strong>
                          {activeTopup.promoDiscount > 0 &&
                            ` · diskon Rp${activeTopup.promoDiscount.toLocaleString('id-ID')}`}
                          {activeTopup.promoBonusCredits > 0 &&
                            ` · +${activeTopup.promoBonusCredits.toLocaleString('id-ID')} kredit bonus`}
                        </p>
                      )}
                      <p className="font-medium text-foreground">
                        Total yang dibayar: Rp{activeTopup.totalAmount.toLocaleString('id-ID')}
                      </p>
                      {activeTopup.status === 'PENDING' && (
                        <div className="space-y-2">
                          <p className="text-muted-foreground">
                            Halaman ini mengecek pembayaran secara otomatis.
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={cancelTopup.isPending}
                            onClick={() => cancelTopup.mutate(activeTopup.id)}
                          >
                            {cancelTopup.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Ban className="h-4 w-4" />
                            )}
                            Batalkan tagihan
                          </Button>
                          {cancelTopup.isError && (
                            <p className="text-sm text-error-text">
                              {getApiErrorMessage(cancelTopup.error, 'Gagal membatalkan tagihan.')}
                            </p>
                          )}
                        </div>
                      )}
                      {activeTopup.status === 'PAID' && (
                        <p className="text-success-text">
                          Pembayaran diterima. Saldo kredit sudah ditambahkan.
                        </p>
                      )}
                      {(activeTopup.status === 'EXPIRED' || activeTopup.status === 'CANCELLED') && (
                        <p className="text-muted-foreground">
                          Tagihan tidak aktif. Buat QRIS baru untuk mencoba lagi.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={staggerItem} className="lg:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle>Riwayat top up QRIS</CardTitle>
                <CardDescription>
                  Menampilkan hingga 25 tagihan terbaru. Tagihan pending kedaluwarsa otomatis.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {topupHistoryQuery.isLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, index) => (
                      <Skeleton key={index} className="h-14 rounded-lg" />
                    ))}
                  </div>
                ) : topupHistoryQuery.data?.length ? (
                  <div className="divide-y divide-border/70">
                    {topupHistoryQuery.data.map((topup) => {
                      const meta = topupStatusMeta(topup.status);
                      const expanded = expandedTopupId === topup.id;
                      return (
                        <div key={topup.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                                <QrCode className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-mono text-sm font-medium text-foreground">
                                  {topup.orderId}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatDate(topup.createdAt)}
                                  {topup.promoCode && ` · promo ${topup.promoCode.code}`}
                                  {topup.status === 'PENDING' && topup.expiresAt && (
                                    <span className="inline-flex items-center gap-1">
                                      {' · '}
                                      <Clock3 className="h-3 w-3" />
                                      berakhir {formatDate(topup.expiresAt)}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 pl-11 sm:pl-0">
                              <div className="text-left sm:text-right">
                                <p className="text-sm font-semibold tabular-nums text-foreground">
                                  {topup.credits.toLocaleString('id-ID')} kredit
                                </p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                  Rp{topup.totalAmount.toLocaleString('id-ID')}
                                </p>
                              </div>
                              <Badge variant={meta.variant}>{meta.label}</Badge>
                              {topup.qrImageUrl && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setExpandedTopupId(expanded ? null : topup.id)}
                                >
                                  {expanded ? 'Sembunyikan' : 'Lihat QR'}
                                </Button>
                              )}
                              {topup.status === 'PENDING' && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={cancelTopup.isPending}
                                  onClick={() => cancelTopup.mutate(topup.id)}
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                  Batalkan
                                </Button>
                              )}
                            </div>
                          </div>
                          {expanded && topup.qrImageUrl && (
                            <div className="mt-3 flex flex-col items-start gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center">
                              <img
                                src={topup.qrImageUrl}
                                alt={`QRIS ${topup.orderId}`}
                                className="h-40 w-40 rounded-lg border border-border bg-white object-contain p-1"
                              />
                              <div className="space-y-1 text-sm">
                                <p className="font-semibold text-foreground">
                                  Selesaikan pembayaran QRIS
                                </p>
                                <p className="text-muted-foreground">
                                  Total:{' '}
                                  <strong className="text-foreground">
                                    Rp{topup.totalAmount.toLocaleString('id-ID')}
                                  </strong>{' '}
                                  · {topup.credits.toLocaleString('id-ID')} kredit
                                </p>
                                {topup.promoCode && (
                                  <p className="text-muted-foreground">
                                    Promo{' '}
                                    <strong className="font-mono text-foreground">
                                      {topup.promoCode.code}
                                    </strong>
                                    {topup.promoDiscount > 0 &&
                                      ` · diskon Rp${topup.promoDiscount.toLocaleString('id-ID')}`}
                                    {topup.promoBonusCredits > 0 &&
                                      ` · +${topup.promoBonusCredits.toLocaleString('id-ID')} kredit bonus`}
                                  </p>
                                )}
                                {topup.qrisString && (
                                  <p className="max-w-md truncate font-mono text-[0.7rem] text-muted-foreground">
                                    {topup.qrisString}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon={<QrCode className="h-5 w-5" />}
                    title="Belum ada top up"
                    description="Tagihan QRIS yang kamu buat akan muncul di sini."
                  />
                )}
                {cancelTopup.isError && (
                  <p className="mt-3 text-sm text-error-text">
                    {getApiErrorMessage(cancelTopup.error, 'Gagal membatalkan tagihan.')}
                  </p>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={staggerItem} className="lg:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle>Riwayat transaksi</CardTitle>
                <CardDescription>50 transaksi terakhir di dompet kredit.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.transactions.length ? (
                  <div className="divide-y divide-border/70">
                    {data.transactions.map((transaction) => {
                      const positive = transaction.amount >= 0;
                      return (
                        <div
                          key={transaction.id}
                          className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                                positive
                                  ? 'bg-success-soft text-success-text'
                                  : 'bg-primary-soft text-primary-soft-foreground',
                              )}
                            >
                              <Coins className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium capitalize text-foreground">
                                {transaction.note || transaction.type.replace(/_/g, ' ')}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {formatDate(transaction.createdAt)}
                              </p>
                            </div>
                          </div>
                          <div className="pl-11 text-left sm:pl-0 sm:text-right">
                            <p
                              className={cn(
                                'text-sm font-semibold tabular-nums',
                                positive ? 'text-success-text' : 'text-foreground',
                              )}
                            >
                              {transaction.amount > 0 ? '+' : ''}
                              {transaction.amount.toLocaleString('id-ID')} kredit
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              Saldo: {transaction.balanceAfter.toLocaleString('id-ID')}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon={<Coins className="h-5 w-5" />}
                    title="Belum ada transaksi"
                    description="Pemakaian dan penambahan kredit akan muncul di sini."
                  />
                )}
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      ) : null}
    </div>
  );
}

function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-xl border border-border/80 bg-card p-5', className)}>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-9 w-32" />
      <Skeleton className="mt-3 h-3 w-40" />
    </div>
  );
}
