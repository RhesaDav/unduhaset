import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownToLine,
  CheckCircle2,
  Clock3,
  Link2,
  Search,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BalanceCard } from '@/components/wallet/BalanceCard';
import { DownloadPromoSummary } from '@/components/promos/DownloadPromoSummary';
import { PublicProductPriceList } from '@/components/products/PublicProductPriceList';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ApiResponse, DownloadOrder, DownloadQuote, WalletData } from '@/types/api';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function StepLabel({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-foreground">
        {step}
      </span>
      <h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
    </div>
  );
}

export function DownloadPage() {
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const [assetUrl, setAssetUrl] = useState('');
  const [quote, setQuote] = useState<DownloadQuote | null>(null);
  const [orderIdempotencyKey, setOrderIdempotencyKey] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState(false);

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
      setErrorMessage(null);
      setOrderSuccess(false);
    },
    onError: (error) =>
      setErrorMessage(getApiErrorMessage(error, 'Gagal memeriksa tautan.')),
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
      setErrorMessage(null);
      setOrderSuccess(true);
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
      setErrorMessage(getApiErrorMessage(error, 'Gagal membuat pesanan.')),
  });

  const handleCheck = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = assetUrl.trim();
    if (!value) {
      setErrorMessage('Tempel tautan aset yang ingin Anda unduh.');
      return;
    }
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== 'https:') throw new Error();
    } catch {
      setErrorMessage('Masukkan tautan HTTPS yang valid.');
      return;
    }
    setQuote(null);
    setOrderIdempotencyKey('');
    setErrorMessage(null);
    setOrderSuccess(false);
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

  const orderLabel = orderMutation.isPending
    ? 'Membuat pesanan…'
    : requiredCredits !== null && requiredCredits > 0
      ? `Unduh · ${requiredCredits.toLocaleString('id-ID')} kredit`
      : requiredCredits === 0
        ? 'Unduh gratis'
        : 'Unduh';

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Pusat unduhan"
        title="Unduh aset digital"
        description="Tempel tautan aset, pilih opsi, lalu bayar dengan kredit."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" />
            Harga berlaku 10 menit
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {orderSuccess ? (
            <Card className="p-6 sm:p-8">
              <div className="flex flex-col items-start gap-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success-text">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-foreground">
                    Pesanan berhasil dibuat
                  </h2>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                    Pantau proses dan unduh hasilnya di halaman riwayat unduhan.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild>
                    <Link to="/history">Lihat riwayat unduhan</Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setOrderSuccess(false);
                      setErrorMessage(null);
                    }}
                  >
                    Unduh aset lain
                  </Button>
                </div>
              </div>
            </Card>
          ) : (
            <>
              <Card className="p-5 sm:p-6">
                <StepLabel step={1} title="Tempel tautan" />
                <form onSubmit={handleCheck} className="mt-4">
                  <label htmlFor="asset-url" className="sr-only">
                    Tautan aset
                  </label>
                  <div
                    className={cn(
                      'flex flex-col gap-2 rounded-xl border border-border bg-background/70 p-2 transition sm:flex-row sm:items-center',
                      'focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5">
                      <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <Input
                        id="asset-url"
                        type="url"
                        inputMode="url"
                        autoComplete="url"
                        value={assetUrl}
                        aria-busy={quoteMutation.isPending}
                        onChange={(event) => {
                          setAssetUrl(event.target.value);
                          setErrorMessage(null);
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
                      {quoteMutation.isPending ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      {quoteMutation.isPending ? 'Memeriksa…' : 'Periksa tautan'}
                    </Button>
                  </div>
                  {!quote && errorMessage && (
                    <p
                      role="alert"
                      className="mt-3 rounded-lg border border-error/20 bg-error-soft p-3 text-sm text-error-text"
                    >
                      {errorMessage}
                    </p>
                  )}
                </form>
                <div className="mt-3 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                  <span>Belum tahu harga?</span>
                  <PublicProductPriceList
                    triggerLabel="Lihat daftar harga"
                    triggerClassName="h-auto border-0 bg-transparent px-1.5 py-1 text-xs font-semibold text-primary shadow-none hover:bg-primary/5 hover:text-primary"
                    modalTitle="Harga produk unduhan"
                    modalDescription="Lihat estimasi harga katalog. Harga final dikonfirmasi setelah tautan aset diperiksa."
                  />
                </div>
              </Card>

              {quote && (
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                  className="space-y-4"
                >
                  <Card className="p-5 sm:p-6">
                    <StepLabel step={2} title="Tinjau hasil" />
                    <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                      {quote.thumbnail && (
                        <img
                          src={quote.thumbnail}
                          alt=""
                          className="h-28 w-full shrink-0 rounded-lg border border-border object-cover sm:h-24 sm:w-36"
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

                    <div className="mt-4 space-y-2" role="radiogroup" aria-label="Pilih opsi unduhan">
                      {quote.options.map((option) => {
                        const selected = selectedOptionId === option.id;
                        return (
                          <label
                            key={option.id}
                            className={cn(
                              'flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-3 transition-colors',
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
                                onChange={() => {
                                  setSelectedOptionId(option.id);
                                  setErrorMessage(null);
                                }}
                              />
                              <span className="min-w-0">
                                <span className="block text-sm font-medium text-foreground">
                                  {option.productName || option.description || option.productId}
                                </span>
                                {option.description && option.productName && (
                                  <span className="block truncate text-xs text-muted-foreground">
                                    {option.description}
                                  </span>
                                )}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              {option.priceCredits === null ? (
                                <span className="text-xs text-warning-text">Harga belum tersedia</span>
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
                                  {option.priceRupiah !== null && option.priceRupiah > 0 && (
                                    <span className="block text-xs text-muted-foreground">
                                      {formatRupiah(option.priceRupiah)}
                                    </span>
                                  )}
                                </>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </Card>

                  <Card className="p-5 sm:p-6">
                    <StepLabel step={3} title="Konfirmasi" />
                    <div className="mt-4 rounded-xl border border-border/70 bg-background/60 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-muted-foreground">Total kredit</span>
                        <span className="text-base font-bold tabular-nums text-foreground">
                          {requiredCredits === null
                            ? '—'
                            : requiredCredits === 0
                              ? 'Gratis'
                              : `${requiredCredits.toLocaleString('id-ID')} kredit`}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                        <span className="text-muted-foreground">Saldo saat ini</span>
                        <span className="font-medium tabular-nums text-foreground">
                          {balance?.toLocaleString('id-ID') ?? '—'} kredit
                        </span>
                      </div>
                      {insufficientBalance && (
                        <p className="mt-3 text-xs text-error-text">
                          Saldo tidak mencukupi untuk opsi ini.
                        </p>
                      )}
                    </div>

                    {selectedOption &&
                      !selectedOption.canOrder &&
                      selectedOption.priceCredits !== null && (
                        <p className="mt-3 text-sm text-warning-text">
                          Opsi ini sedang tidak tersedia untuk dipesan. Pilih opsi lain.
                        </p>
                      )}

                    {errorMessage && (
                      <p
                        role="alert"
                        className="mt-3 rounded-lg border border-error/20 bg-error-soft p-3 text-sm text-error-text"
                      >
                        {errorMessage}
                      </p>
                    )}

                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <Button
                        size="lg"
                        className="sm:flex-1"
                        disabled={!canOrder || orderMutation.isPending || insufficientBalance}
                        onClick={() => orderMutation.mutate()}
                      >
                        <ArrowDownToLine className="h-4 w-4" />
                        {orderLabel}
                      </Button>
                      {insufficientBalance && (
                        <Button asChild size="lg" variant="outline">
                          <Link to="/wallet">
                            <Wallet className="h-4 w-4" />
                            Top up kredit
                          </Link>
                        </Button>
                      )}
                    </div>
                  </Card>
                </motion.div>
              )}
            </>
          )}
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <div className="space-y-4 lg:sticky lg:top-24">
            <Link
              to="/wallet"
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <div className="transition-transform duration-300 group-hover:-translate-y-0.5">
                <BalanceCard
                  compact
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
            <Card className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Pintasan
              </p>
              <div className="mt-2 flex flex-col gap-1">
                <PublicProductPriceList
                  triggerLabel="Daftar harga produk"
                  triggerClassName="h-auto w-full justify-start border-0 bg-transparent px-2 py-2 text-sm font-medium text-foreground shadow-none hover:bg-accent/70"
                  modalTitle="Harga produk unduhan"
                  modalDescription="Lihat estimasi harga katalog. Harga final dikonfirmasi setelah tautan aset diperiksa."
                />
                <Button
                  asChild
                  variant="ghost"
                  className="h-auto w-full justify-start px-2 py-2 text-sm font-medium"
                >
                  <Link to="/history">Riwayat unduhan</Link>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  className="h-auto w-full justify-start px-2 py-2 text-sm font-medium"
                >
                  <Link to="/wallet">Buka dompet kredit</Link>
                </Button>
              </div>
            </Card>
          </div>
        </aside>
      </div>
    </div>
  );
}
