import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Package,
  QrCode,
  Search,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardDescription, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import type { BundleEntitlementItem, PublicBundle, QrisPurchaseResponse } from '@/types/api';

export function MemberBundleSection() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllBundles, setShowAllBundles] = useState(false);

  const bundlesQuery = useQuery({
    queryKey: ['public-bundles'],
    queryFn: async () => (await api.get<{ bundles: PublicBundle[] }>('/bundles')).data.bundles,
  });

  const entitlementsQuery = useQuery({
    queryKey: ['my-bundle-entitlements'],
    queryFn: async () =>
      (await api.get<{ entitlements: BundleEntitlementItem[] }>('/bundles/my/entitlements')).data
        .entitlements,
  });
  const bundles = bundlesQuery.data ?? [];
  const entitlements = entitlementsQuery.data ?? [];

  const purchaseMutation = useMutation({
    mutationFn: async ({
      bundleId,
      paymentMethod,
    }: {
      bundleId: string;
      bundleName: string;
      paymentMethod: 'WALLET' | 'QRIS';
    }) =>
      (
        await api.post<QrisPurchaseResponse>(`/bundles/${bundleId}/purchase`, {
          paymentMethod,
        })
      ).data,
    onSuccess: async (res, vars) => {
      setErrorMsg(null);
      if (vars.paymentMethod === 'QRIS') {
        setSuccessMsg(null);
        navigate(`/wallet/pembayaran/paket/${res.purchase.id}`);
      } else {
        setSuccessMsg(`Paket ${vars.bundleName} aktif dan kuota unduhan sudah ditambahkan.`);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-bundle-entitlements'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
        queryClient.invalidateQueries({ queryKey: ['public-bundles'] }),
      ]);
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg(getApiErrorMessage(err, 'Gagal membeli paket.'));
    },
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredBundles = normalizedQuery
    ? bundles.filter(
        (b) =>
          b.name.toLowerCase().includes(normalizedQuery) ||
          (b.description && b.description.toLowerCase().includes(normalizedQuery)) ||
          b.items.some((item) => item.product.name.toLowerCase().includes(normalizedQuery)),
      )
    : bundles;

  const INITIAL_VISIBLE_BUNDLES = 3;
  const hasMoreBundles = !normalizedQuery && filteredBundles.length > INITIAL_VISIBLE_BUNDLES;
  const visibleBundles =
    hasMoreBundles && !showAllBundles
      ? filteredBundles.slice(0, INITIAL_VISIBLE_BUNDLES)
      : filteredBundles;

  const groupedEntitlements = Object.values(
    entitlements.reduce<
      Record<
        string,
        {
          purchaseId: string;
          bundleName: string;
          expiresAt: string | null;
          totalRemaining: number;
          totalQuota: number;
          products: Record<
            string,
            { productId: string; productName: string; remaining: number; total: number }
          >;
        }
      >
    >((acc, ent) => {
      const expiryKey = ent.expiresAt
        ? new Date(ent.expiresAt).toLocaleDateString('id-ID')
        : 'never';
      const key = `${ent.bundlePurchase.bundle.name}::${expiryKey}`;
      if (!acc[key]) {
        acc[key] = {
          purchaseId: key,
          bundleName: ent.bundlePurchase.bundle.name,
          expiresAt: ent.expiresAt,
          totalRemaining: 0,
          totalQuota: 0,
          products: {},
        };
      }
      const remaining = ent.quotaTotal - ent.quotaUsed;
      acc[key].totalRemaining += remaining;
      acc[key].totalQuota += ent.quotaTotal;
      if (!acc[key].products[ent.product.id]) {
        acc[key].products[ent.product.id] = {
          productId: ent.product.id,
          productName: ent.product.name,
          remaining: 0,
          total: 0,
        };
      }
      acc[key].products[ent.product.id].remaining += remaining;
      acc[key].products[ent.product.id].total += ent.quotaTotal;
      return acc;
    }, {}),
  )
    .map((group) => ({
      ...group,
      items: Object.values(group.products),
    }))
    .sort((a, b) => {
      if (!a.expiresAt && !b.expiresAt) return 0;
      if (!a.expiresAt) return 1;
      if (!b.expiresAt) return -1;
      return new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
    });

  return (
    <div className="space-y-6">
      {(bundlesQuery.isError || entitlementsQuery.isError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border border-error/20 bg-error-soft p-3 text-sm text-error-text"
        >
          <span>
            {bundlesQuery.isError && entitlementsQuery.isError
              ? 'Paket dan kuota gagal dimuat.'
              : bundlesQuery.isError
                ? 'Paket gagal dimuat.'
                : 'Kuota gagal dimuat.'}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (bundlesQuery.isError) void bundlesQuery.refetch();
              if (entitlementsQuery.isError) void entitlementsQuery.refetch();
            }}
          >
            Coba lagi
          </Button>
        </div>
      )}
      <section className="@container min-w-0 space-y-4">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Package className="h-4 w-4" /> Kuota paket aktif
          </CardTitle>
          <CardDescription>
            Kuota otomatis digunakan saat mengunduh produk terkait (0 kredit).
          </CardDescription>
        </div>
        {entitlementsQuery.isLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          groupedEntitlements.length === 0 &&
          !entitlementsQuery.isError && (
            <p className="rounded-xl border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground">
              Belum ada kuota paket aktif.
            </p>
          )
        )}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-3">
          {groupedEntitlements.map((group) => (
            <div
              key={group.purchaseId}
              className="min-w-0 rounded-xl border border-border bg-card p-4 text-sm shadow-xs"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-foreground">{group.bundleName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {group.expiresAt
                        ? `Berlaku s/d ${new Date(group.expiresAt).toLocaleDateString('id-ID')}`
                        : 'Tanpa batas waktu'}
                    </p>
                  </div>
                  <Badge variant="success" className="shrink-0">
                    Sisa {group.totalRemaining}/{group.totalQuota}
                  </Badge>
                </div>
                <ul className="mt-3 space-y-2 border-t border-border/60 pt-3 text-sm text-muted-foreground">
                  {group.items.map((item) => (
                    <li key={item.productId} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 break-words">• {item.productName}</span>
                      <span className="shrink-0 font-medium text-foreground tabular-nums">
                        {item.remaining}/{item.total}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="@container min-w-0 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle className="text-lg">
              Paket tersedia
              {!bundlesQuery.isLoading && !bundlesQuery.isError && ` (${bundles.length})`}
            </CardTitle>
            <CardDescription>
              Beli paket kuota unduhan dengan saldo kredit atau QRIS.
            </CardDescription>
          </div>
          {bundles.length > 3 && (
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari paket atau produk…"
                className="pl-9"
                aria-label="Cari paket bundling"
              />
            </div>
          )}
        </div>
        <div className="space-y-4">
          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-error/20 bg-error-soft p-3 text-sm text-error-text"
            >
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p
              role="status"
              aria-live="polite"
              className="flex items-start gap-1.5 rounded-lg border border-success/20 bg-success-soft p-3 text-sm text-success-text"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              {successMsg}
            </p>
          )}
          {bundlesQuery.isLoading ? (
            <div role="status" aria-label="Memuat paket" className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-40 rounded-xl" />
              <Skeleton className="h-40 rounded-xl" />
            </div>
          ) : bundlesQuery.isError && !bundlesQuery.data ? null : bundles.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground">
              Belum ada paket yang tersedia.
            </p>
          ) : visibleBundles.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
              Tidak ada paket bundling yang cocok dengan "{searchQuery}".
            </p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-3">
              {visibleBundles.map((b) => (
                <div
                  key={b.id}
                  className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs transition-colors hover:border-input"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-semibold leading-snug text-foreground">{b.name}</h4>
                        {b.description && (
                          <p className="mt-1 text-sm text-muted-foreground">{b.description}</p>
                        )}
                      </div>
                      <div className="shrink-0 rounded-lg bg-muted/50 px-2.5 py-1 text-right">
                        <p className="text-sm font-bold tabular-nums text-foreground">
                          {b.priceCredits.toLocaleString('id-ID')} kredit
                        </p>
                        <p className="text-sm tabular-nums text-muted-foreground">
                          Rp{b.priceRupiah.toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                    <ul className="space-y-2 border-t border-border/60 pt-3 text-sm text-muted-foreground">
                      {b.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-2">
                          <span className="min-w-0 break-words">• {item.product.name}</span>
                          <span className="shrink-0 font-medium text-foreground tabular-nums">
                            {item.quota}x
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      disabled={purchaseMutation.isPending}
                      onClick={() =>
                        purchaseMutation.mutate({
                          bundleId: b.id,
                          bundleName: b.name,
                          paymentMethod: 'WALLET',
                        })
                      }
                    >
                      <Wallet className="mr-1.5 h-3.5 w-3.5" /> Saldo
                    </Button>
                    <Button
                      className="flex-1"
                      disabled={purchaseMutation.isPending}
                      onClick={() =>
                        purchaseMutation.mutate({
                          bundleId: b.id,
                          bundleName: b.name,
                          paymentMethod: 'QRIS',
                        })
                      }
                    >
                      <QrCode className="mr-1.5 h-3.5 w-3.5" /> QRIS
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {hasMoreBundles && (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowAllBundles((prev) => !prev)}
              >
                {showAllBundles ? (
                  <>
                    <ChevronUp className="mr-1.5 h-4 w-4" />
                    Tampilkan lebih sedikit
                  </>
                ) : (
                  <>
                    <ChevronDown className="mr-1.5 h-4 w-4" />
                    Lihat semua paket ({filteredBundles.length})
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
