import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Download,
  Loader2,
  QrCode,
  ShieldCheck,
  Wallet as WalletIcon,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import type {
  ApiResponse,
  BundlePurchase,
  TopupTransaction,
} from '@/types/api';

function formatRupiah(value: number) {
  return `Rp${value.toLocaleString('id-ID')}`;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function useCountdown(expiresAt: string | null | undefined, active: boolean) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active || !expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active, expiresAt]);

  if (!expiresAt) return { expired: false, label: null as string | null };
  const diffMs = new Date(expiresAt).getTime() - now;
  if (diffMs <= 0) return { expired: true, label: '00:00' };
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const label =
    hours > 0 ? `${hours}j ${pad(minutes)}m ${pad(seconds)}d` : `${pad(minutes)}:${pad(seconds)}`;
  return { expired: false, label };
}

function CountdownBadge({
  expiresAt,
  active,
}: {
  expiresAt: string | null | undefined;
  active: boolean;
}) {
  const { label, expired } = useCountdown(expiresAt, active);
  if (!label) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
      <Clock3 className="h-3.5 w-3.5" />
      {expired ? 'Waktu habis' : `Berakhir dalam ${label}`}
    </span>
  );
}

function QrPanel({
  qrImageUrl,
  qrisString,
  orderId,
}: {
  qrImageUrl?: string | null;
  qrisString?: string | null;
  orderId: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      {qrImageUrl ? (
        <img
          src={qrImageUrl}
          alt={`QRIS untuk pembayaran ${orderId}`}
          className="h-64 w-64 rounded-xl border border-border bg-white object-contain p-2 shadow-sm"
        />
      ) : qrisString ? (
        <pre className="w-full max-w-sm overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-border bg-muted/40 p-4 font-mono text-xs text-foreground">
          {qrisString}
        </pre>
      ) : (
        <div className="flex h-64 w-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 text-center text-sm text-muted-foreground">
          <QrCode className="h-8 w-8" />
          QR belum tersedia. Muat ulang halaman.
        </div>
      )}
      <p className="font-mono text-xs text-muted-foreground">{orderId}</p>
    </div>
  );
}

function PaymentLoading() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Skeleton className="h-96 rounded-xl lg:col-span-7" />
      <Skeleton className="h-96 rounded-xl lg:col-span-5" />
    </div>
  );
}

function PaymentError({ message }: { message: string }) {
  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-col items-start gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-error-soft text-error-text">
          <XCircle className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            Tagihan tidak dapat dimuat
          </h2>
          <p role="alert" className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
            {message}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/wallet">
            <ArrowLeft className="h-4 w-4" /> Kembali ke Dompet
          </Link>
        </Button>
      </div>
    </Card>
  );
}

function TopupPayment({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const topupQuery = useQuery({
    queryKey: ['wallet-topup', id],
    queryFn: async () =>
      (await api.get<ApiResponse<TopupTransaction>>(`/wallet/topups/${id}`)).data.data,
    refetchInterval: (query) => (query.state.data?.status === 'PENDING' ? 3000 : false),
  });

  const cancelMutation = useMutation({
    mutationFn: async () =>
      (await api.post<ApiResponse<TopupTransaction>>(`/wallet/topups/${id}/cancel`)).data.data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wallet-topup', id] }),
        queryClient.invalidateQueries({ queryKey: ['wallet-topups'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
      ]);
    },
  });

  const topup = topupQuery.data;
  const status = topup?.status;

  useEffect(() => {
    if (status === 'PAID') {
      void queryClient.invalidateQueries({ queryKey: ['wallet'] });
      void queryClient.invalidateQueries({ queryKey: ['wallet-topups'] });
    }
  }, [status, queryClient]);

  if (topupQuery.isLoading) return <PaymentLoading />;
  if (topupQuery.isError || !topup) {
    return (
      <PaymentError
        message={getApiErrorMessage(topupQuery.error, 'Tagihan top up tidak ditemukan.')}
      />
    );
  }

  if (status === 'PAID') {
    return (
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success-text">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Pembayaran berhasil
            </h2>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              <strong className="text-foreground">
                {topup.credits.toLocaleString('id-ID')} kredit
              </strong>{' '}
              sudah ditambahkan ke saldo Anda. Total dibayar{' '}
              {formatRupiah(topup.totalAmount)}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/wallet">Kembali ke Dompet</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/download">
                <Download className="h-4 w-4" /> Unduh aset
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (status === 'EXPIRED' || status === 'CANCELLED') {
    const expired = status === 'EXPIRED';
    return (
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning-text">
            <Clock3 className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              {expired ? 'Tagihan kedaluwarsa' : 'Tagihan dibatalkan'}
            </h2>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              {expired
                ? 'Batas waktu pembayaran sudah lewat. Buat tagihan QRIS baru untuk menambah saldo.'
                : 'Tagihan ini sudah tidak aktif. Anda dapat membuat tagihan QRIS baru kapan saja.'}
            </p>
          </div>
          <Button asChild>
            <Link to="/wallet">Kembali ke Dompet</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <QrCode className="h-4 w-4" /> Pindai QRIS
              </CardTitle>
              <CountdownBadge expiresAt={topup.expiresAt} active={status === 'PENDING'} />
            </div>
            <CardDescription>
              Buka aplikasi bank atau dompet digital, lalu pindai kode QR di bawah ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <QrPanel
              qrImageUrl={topup.qrImageUrl}
              qrisString={topup.qrisString}
              orderId={topup.orderId}
            />
            <p
              role="status"
              aria-live="polite"
              className="flex items-center justify-center gap-2 text-center text-xs text-muted-foreground"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Kami mengecek status pembayaran otomatis setiap 3 detik.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Rincian pembayaran</CardTitle>
            <CardDescription>Top up saldo kredit via QRIS.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Nominal top up</span>
              <span className="font-medium tabular-nums text-foreground">
                {formatRupiah(topup.amount)}
              </span>
            </div>
            {topup.promoCode && topup.promoDiscount > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">
                  Diskon promo{' '}
                  <span className="font-mono text-xs">{topup.promoCode.code}</span>
                </span>
                <span className="font-medium tabular-nums text-success-text">
                  −{formatRupiah(topup.promoDiscount)}
                </span>
              </div>
            )}
            {topup.promoBonusCredits > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Bonus kredit</span>
                <span className="font-medium tabular-nums text-success-text">
                  +{topup.promoBonusCredits.toLocaleString('id-ID')} kredit
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Kredit diterima</span>
              <span className="font-medium tabular-nums text-foreground">
                {topup.credits.toLocaleString('id-ID')} kredit
              </span>
            </div>
            {topup.uniqueCode > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Kode unik</span>
                <span className="font-medium tabular-nums text-foreground">
                  {topup.uniqueCode}
                </span>
              </div>
            )}
            <div className="h-px bg-border" />
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold text-foreground">Total dibayar</span>
              <span className="text-lg font-bold tabular-nums text-foreground">
                {formatRupiah(topup.totalAmount)}
              </span>
            </div>
            <p className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Bayar sesuai total hingga digit terakhir agar pembayaran langsung terverifikasi.
            </p>

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="sm:flex-1"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate()}
              >
                {cancelMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Batalkan tagihan
              </Button>
              <Button asChild variant="ghost" className="sm:flex-1">
                <Link to="/wallet">
                  <WalletIcon className="h-4 w-4" /> Dompet
                </Link>
              </Button>
            </div>
            {cancelMutation.isError && (
              <p role="alert" className="text-sm text-error-text">
                {getApiErrorMessage(cancelMutation.error, 'Gagal membatalkan tagihan.')}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Dibuat {formatDateTime(topup.createdAt)}
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function BundlePayment({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const purchaseQuery = useQuery({
    queryKey: ['bundle-purchase', id],
    queryFn: async () =>
      (await api.get<{ purchase: BundlePurchase }>(`/bundles/my/purchases/${id}`)).data.purchase,
    refetchInterval: (query) => (query.state.data?.status === 'PENDING' ? 3000 : false),
  });

  const purchase = purchaseQuery.data;
  const status = purchase?.status;

  useEffect(() => {
    if (status === 'PAID') {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-bundle-entitlements'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
        queryClient.invalidateQueries({ queryKey: ['public-bundles'] }),
        queryClient.invalidateQueries({ queryKey: ['bundle-purchases'] }),
      ]);
    }
  }, [status, queryClient]);

  if (purchaseQuery.isLoading) return <PaymentLoading />;
  if (purchaseQuery.isError || !purchase) {
    return (
      <PaymentError
        message={getApiErrorMessage(purchaseQuery.error, 'Transaksi pembelian paket tidak ditemukan.')}
      />
    );
  }

  if (status === 'PAID') {
    return (
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success-text">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-foreground">Paket aktif</h2>
              <Badge variant="success">Lunas</Badge>
            </div>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              Paket <strong className="text-foreground">{purchase.bundle.name}</strong> sudah aktif
              dan kuota unduhan telah ditambahkan ke akun Anda.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/wallet">Kembali ke Dompet</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/download">
                <Download className="h-4 w-4" /> Unduh aset
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (status === 'EXPIRED' || status === 'CANCELLED') {
    const expired = status === 'EXPIRED';
    return (
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning-text">
            <Clock3 className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              {expired ? 'Tagihan kedaluwarsa' : 'Tagihan dibatalkan'}
            </h2>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              Paket {purchase.bundle.name} belum aktif. Buat pembelian QRIS baru dari halaman
              Dompet bila masih ingin membeli paket ini.
            </p>
          </div>
          <Button asChild>
            <Link to="/wallet">Kembali ke Dompet</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <QrCode className="h-4 w-4" /> Pindai QRIS
              </CardTitle>
              <CountdownBadge expiresAt={purchase.expiresAt} active={status === 'PENDING'} />
            </div>
            <CardDescription>
              Buka aplikasi bank atau dompet digital, lalu pindai kode QR di bawah ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <QrPanel
              qrImageUrl={purchase.qrImageUrl}
              qrisString={purchase.qrisString}
              orderId={purchase.orderId}
            />
            <p
              role="status"
              aria-live="polite"
              className="flex items-center justify-center gap-2 text-center text-xs text-muted-foreground"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Kami mengecek status pembayaran otomatis setiap 3 detik.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Rincian paket</CardTitle>
            <CardDescription>{purchase.bundle.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Nama paket</span>
              <span className="font-medium text-foreground">{purchase.bundle.name}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Harga paket</span>
              <span className="font-medium tabular-nums text-foreground">
                {purchase.priceCredits.toLocaleString('id-ID')} kredit
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Nominal</span>
              <span className="font-medium tabular-nums text-foreground">
                {formatRupiah(purchase.amountRupiah)}
              </span>
            </div>
            {purchase.uniqueCode > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Kode unik</span>
                <span className="font-medium tabular-nums text-foreground">
                  {purchase.uniqueCode}
                </span>
              </div>
            )}
            <div className="h-px bg-border" />
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold text-foreground">Total dibayar</span>
              <span className="text-lg font-bold tabular-nums text-foreground">
                {formatRupiah(purchase.totalAmount)}
              </span>
            </div>
            <p className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Tagihan kedaluwarsa otomatis. Tidak ada potongan saldo kredit untuk pembayaran QRIS.
            </p>
            <Button asChild variant="ghost" className="w-full">
              <Link to="/wallet">
                <ArrowLeft className="h-4 w-4" /> Kembali ke Dompet
              </Link>
            </Button>
            <p className="text-xs text-muted-foreground">
              Dibuat {formatDateTime(purchase.createdAt)}
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export function PaymentQrPage() {
  const { jenis, id } = useParams<{ jenis: string; id: string }>();

  if (jenis !== 'topup' && jenis !== 'paket') {
    return <PaymentError message="Jenis pembayaran tidak dikenali." />;
  }
  if (!id) {
    return <PaymentError message="Nomor tagihan tidak ditemukan." />;
  }

  const isTopup = jenis === 'topup';

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Pembayaran QRIS"
        title={isTopup ? 'Selesaikan top up kredit' : 'Selesaikan pembayaran paket'}
        description={
          isTopup
            ? 'Bayar tagihan QRIS sebelum kedaluwarsa agar saldo kredit langsung bertambah.'
            : 'Bayar tagihan QRIS sebelum kedaluwarsa agar paket kuota langsung aktif.'
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/wallet">
              <WalletIcon className="h-4 w-4" /> Dompet
            </Link>
          </Button>
        }
      />
      {isTopup ? <TopupPayment id={id} /> : <BundlePayment id={id} />}
    </div>
  );
}
