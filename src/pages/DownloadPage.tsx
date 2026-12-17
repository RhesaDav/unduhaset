import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDownToLine, Clock3, Link2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BalanceCard } from '@/components/wallet/BalanceCard';
import { MemberBundleSection } from '@/components/bundles/MemberBundleSection';
import { DownloadPromoSummary } from '@/components/promos/DownloadPromoSummary';
import { PublicProductPriceList } from '@/components/products/PublicProductPriceList';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { staggerContainer, staggerItem } from '@/lib/motion';
import type { ApiResponse, DownloadOrder, DownloadQuote, WalletData } from '@/types/api';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function DownloadPage() {
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const [assetUrl, setAssetUrl] = useState('');
  const [quote, setQuote] = useState<DownloadQuote | null>(null);
  const [orderIdempotencyKey, setOrderIdempotencyKey] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const walletQuery = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get<ApiResponse<WalletData>>('/wallet/me')).data.data,
  });

  const quoteMutation = useMutation({
    mutationFn: async (url: string) =>
      (await api.post<ApiResponse<DownloadQuote>>('/downloads/quotes', { url })).data.data,
    onSuccess: (newQuote) => {
      setQuote(newQuote);
      setOrderIdempotencyKey(crypto.randomUUID());
      setSelectedOptionId(
        newQuote.options.find((option) => option.selected)?.id ?? newQuote.options[0]?.id ?? '',
      );
      setNotice(null);
    },
    onError: (error) =>
      setNotice({ type: 'error', text: getApiErrorMessage(error, 'Gagal memeriksa tautan.') }),
  });

  const orderMutation = useMutation({
    mutationFn: async () => {
      if (!quote) throw new Error('Periksa tautan terlebih dahulu.');
      return (
        await api.post<ApiResponse<DownloadOrder>>('/downloads/orders', {
          quoteId: quote.id,
          quoteOptionId: selectedOptionId,
          idempotencyKey: orderIdempotencyKey,
        })
      ).data.data;
    },
    onSuccess: async () => {
      setNotice({
        type: 'success',
        text: 'Pesanan dibuat. Pantau proses dan unduh hasilnya di riwayat unduhan.',
      });
      setQuote(null);
      setOrderIdempotencyKey('');
      setAssetUrl('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
        queryClient.invalidateQueries({ queryKey: ['download-history'] }),
        queryClient.invalidateQueries({ queryKey: ['download-promos'] }),
        queryClient.invalidateQueries({ queryKey: ['my-bundle-entitlements'] }),
        queryClient.invalidateQueries({ queryKey: ['overview-stats'] }),
      ]);
    },
    onError: (error) =>
      setNotice({ type: 'error', text: getApiErrorMessage(error, 'Gagal membuat pesanan.') }),
  });

  const handleCheck = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = assetUrl.trim();
    if (!value) {
      setNotice({ type: 'error', text: 'Tempel tautan aset yang ingin Anda unduh.' });
      return;
    }
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:') throw new Error();
    } catch {
      setNotice({
        type: 'error',
        text: 'Masukkan tautan HTTPS yang valid.',
      });
      return;
    }
    setQuote(null);
    setOrderIdempotencyKey('');
    setNotice(null);
    quoteMutation.mutate(value);
  };

  const selectedOption = quote?.options.find((option) => option.id === selectedOptionId);
  const canOrder = Boolean(selectedOption?.canOrder && selectedOption.priceCredits !== null);
  const balance = walletQuery.data?.balance;
  const requiredCredits = selectedOption?.priceCredits ?? null;
  const insufficientBalance =
    requiredCredits !== null &&
    requiredCredits > 0 &&
    (balance === undefined || balance < requiredCredits);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Unduh aset"
        title="Unduh aset"
        description="Tempel tautan aset, pilih opsi, dan unduh dengan kredit."
        actions={
          <Button asChild variant="outline">
            <Link to="/history">Riwayat unduhan</Link>
          </Button>
        }
      />

      <motion.div
        variants={staggerContainer}
        initial={reduceMotion ? false : 'hidden'}
        animate="show"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        <motion.div variants={staggerItem} className="lg:col-span-8">
          <Card className="relative flex h-full flex-col overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
            />
            <div className="relative flex flex-1 flex-col p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default" className="gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Download center
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock3 className="h-3.5 w-3.5" />
                  Harga berlaku 10 menit
                </span>
              </div>

              <h2 className="mt-4 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Tempel tautan, lihat harga, lalu unduh.
              </h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Kami tampilkan opsi dan biaya kredit sebelum pesanan dibuat. Tidak ada biaya
                tersembunyi.
              </p>

              <form onSubmit={handleCheck} className="mt-6">
                <label
                  htmlFor="asset-url"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  Tautan aset
                </label>
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/70 p-2 transition focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5">
                    <Link2 className="h-4.5 w-4.5 shrink-0 text-muted-foreground" aria-hidden />
                    <Input
                      id="asset-url"
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      value={assetUrl}
                      onChange={(event) => {
                        setAssetUrl(event.target.value);
                        setNotice(null);
                        setQuote(null);
                      }}
                      placeholder="https://www.example.com/…"
                      className="h-11 min-w-0 border-0 px-0 shadow-none focus-visible:ring-0"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="lg"
                    disabled={quoteMutation.isPending}
                    className="shrink-0"
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                    {quoteMutation.isPending ? 'Memeriksa…' : 'Cek harga'}
                  </Button>
                </div>
                {quote?.source && (
                  <p className="mt-2.5 text-xs text-muted-foreground">
                    Diterima dari {quote.source}
                  </p>
                )}
                {notice && (
                  <p
                    role="status"
                    aria-live="polite"
                    className={cn(
                      'mt-3 rounded-lg border p-3 text-sm',
                      notice.type === 'error'
                        ? 'border-error/20 bg-error-soft text-error-text'
                        : 'border-success/20 bg-success-soft text-success-text',
                    )}
                  >
                    {notice.text}
                  </p>
                )}
              </form>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">Ingin cek harga dulu?</span>
                <PublicProductPriceList
                  triggerLabel="Buka daftar harga"
                  triggerClassName="h-auto border-0 bg-transparent px-1.5 py-1 text-xs font-semibold text-primary shadow-none hover:bg-primary/5 hover:text-primary"
                  modalTitle="Harga produk unduhan"
                  modalDescription="Lihat estimasi harga katalog. Harga final dikonfirmasi setelah tautan aset diperiksa."
                />
              </div>

              {quote && (
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                  className="mt-6 rounded-xl border border-border bg-background/60 p-4 sm:p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {quote.thumbnail && (
                      <img
                        src={quote.thumbnail}
                        alt=""
                        className="h-28 w-full rounded-lg border border-border object-cover sm:w-36"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <Badge variant="secondary" className="capitalize">
                        {quote.source}
                      </Badge>
                      <h3 className="mt-2 text-base font-semibold text-foreground">
                        {quote.title}
                      </h3>
                      <a
                        href={quote.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 block truncate text-xs text-primary hover:underline"
                      >
                        {quote.url}
                      </a>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {quote.options.map((option) => {
                      const selected = selectedOptionId === option.id;
                      return (
                        <label
                          key={option.id}
                          className={cn(
                            'flex cursor-pointer items-center justify-between gap-4 rounded-lg border p-3 transition-colors',
                            selected
                              ? 'border-primary/60 bg-primary-soft/50 ring-2 ring-primary/10'
                              : 'border-border bg-card hover:border-input',
                          )}
                        >
                          <span className="flex min-w-0 items-start gap-3">
                            <input
                              type="radio"
                              name="quote-option"
                              className="mt-1 accent-primary"
                              checked={selected}
                              onChange={() => setSelectedOptionId(option.id)}
                            />
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-foreground">
                                {option.productName || option.description || option.productId}
                              </span>
                              <span className="block truncate font-mono text-[0.7rem] text-muted-foreground">
                                ID: {option.productId}
                              </span>
                            </span>
                          </span>
                          <span className="shrink-0 text-right">
                            {option.priceCredits === null ? (
                              <span className="text-xs text-warning-text">
                                Produk belum diatur admin
                              </span>
                            ) : (
                              <>
                                {option.discountCredits > 0 && (
                                  <span
                                    className="mb-1 inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[0.65rem] font-semibold text-success-text"
                                    title={`Kode promo ${option.promoCode} diterapkan.`}
                                  >
                                    Promo · {option.promoCode}
                                  </span>
                                )}
                                {option.promoCode && option.promoRemainingUses !== null && (
                                  <span className="mb-1 block text-[0.65rem] font-medium text-muted-foreground">
                                    Sisa {option.promoRemainingUses}x untuk akun Anda
                                  </span>
                                )}
                                <span className="block text-sm font-bold text-foreground">
                                  {option.priceCredits === 0
                                    ? 'Gratis'
                                    : `${option.priceCredits.toLocaleString('id-ID')} kredit`}
                                </span>
                                {option.discountCredits > 0 &&
                                  option.originalPriceCredits !== null && (
                                    <span className="block text-xs text-muted-foreground line-through">
                                      {option.originalPriceCredits.toLocaleString('id-ID')} kredit
                                    </span>
                                  )}
                                {option.priceRupiah !== null ? (
                                  <span className="text-xs text-muted-foreground">
                                    {option.priceRupiah === 0
                                      ? 'Potongan promo'
                                      : formatRupiah(option.priceRupiah)}
                                  </span>
                                ) : (
                                  <span className="text-xs text-warning-text">
                                    Nilai Rupiah / credit belum diatur
                                  </span>
                                )}
                              </>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-sm text-muted-foreground">
                      Saldo saat ini:{' '}
                      <strong className="text-foreground">
                        {balance?.toLocaleString('id-ID') ?? '—'} kredit
                      </strong>
                      {insufficientBalance && (
                        <p className="mt-1 text-xs text-error-text">Saldo tidak mencukupi.</p>
                      )}
                    </div>
                    <Button
                      disabled={!canOrder || orderMutation.isPending || insufficientBalance}
                      onClick={() => orderMutation.mutate()}
                    >
                      {orderMutation.isPending
                        ? 'Membuat pesanan…'
                        : `Unduh${
                            requiredCredits !== null && requiredCredits > 0
                              ? ` · ${requiredCredits.toLocaleString('id-ID')} kredit`
                              : requiredCredits === 0
                                ? ' gratis'
                                : ''
                          }`}
                    </Button>
                  </div>
                  {orderMutation.isError && (
                    <p role="alert" className="mt-3 text-sm text-error-text">
                      {getApiErrorMessage(orderMutation.error, 'Gagal membuat pesanan.')}
                    </p>
                  )}
                  {selectedOption &&
                    !selectedOption.canOrder &&
                    selectedOption.priceCredits !== null && (
                      <p className="mt-3 text-sm text-warning-text">
                        Admin perlu mengatur nilai Rupiah per credit sebelum produk ini dapat
                        dipesan.
                      </p>
                    )}
                </motion.div>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-2 pt-5 text-xs text-muted-foreground">
                {quote?.source ? (
                  <span>
                    Sumber terdeteksi:{' '}
                    <span className="font-medium capitalize text-foreground">{quote.source}</span>
                  </span>
                ) : (
                  <span>Harga mengikuti produk aktif yang diatur admin.</span>
                )}
              </div>
            </div>
          </Card>
        </motion.div>

        <motion.div variants={staggerItem} className="space-y-4 lg:col-span-4">
          <Link
            to="/wallet"
            className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <div className="transition-transform duration-300 group-hover:-translate-y-0.5">
              <BalanceCard
                balance={balance}
                rupiahPerCredit={walletQuery.data?.rupiahPerCredit}
                loading={walletQuery.isLoading}
              />
            </div>
          </Link>
          <DownloadPromoSummary
            onClaimed={() => {
              if (quote && assetUrl.trim()) quoteMutation.mutate(assetUrl.trim());
            }}
          />
        </motion.div>
      </motion.div>

      <MemberBundleSection />
    </div>
  );
}
