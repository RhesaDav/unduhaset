import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, QrCode, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api, getApiErrorMessage } from '@/lib/api';

interface PublicBundle {
  id: string;
  name: string;
  description: string | null;
  priceCredits: number;
  priceRupiah: number;
  validDays: number | null;
  items: {
    id: string;
    quota: number;
    product: { id: string; name: string };
  }[];
}

interface BundleEntitlementItem {
  id: string;
  quotaTotal: number;
  quotaUsed: number;
  expiresAt: string | null;
  product: { id: string; name: string };
  bundlePurchase: { bundle: { name: string } };
}

interface QrisPurchaseResponse {
  purchase: {
    id: string;
    orderId: string;
    totalAmount: number;
    qrImageUrl?: string | null;
    qrisString?: string | null;
  };
}

export function MemberBundleSection() {
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrisPreview, setQrisPreview] = useState<QrisPurchaseResponse['purchase'] | null>(null);

  const { data: bundles = [] } = useQuery({
    queryKey: ['public-bundles'],
    queryFn: async () => (await api.get<{ bundles: PublicBundle[] }>('/bundles')).data.bundles,
  });

  const { data: entitlements = [] } = useQuery({
    queryKey: ['my-bundle-entitlements'],
    queryFn: async () =>
      (await api.get<{ entitlements: BundleEntitlementItem[] }>('/bundles/my/entitlements')).data
        .entitlements,
  });

  const purchaseMutation = useMutation({
    mutationFn: async ({
      bundleId,
      paymentMethod,
    }: {
      bundleId: string;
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
        setQrisPreview(res.purchase);
      } else {
        setQrisPreview(null);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-bundle-entitlements'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
      ]);
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err, 'Gagal membeli paket.')),
  });

  if (bundles.length === 0 && entitlements.length === 0) return null;

  return (
    <div className="space-y-4">
      {entitlements.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4" /> Kuota Paket Aktif Anda
            </CardTitle>
            <CardDescription>
              Kuota otomatis digunakan saat mengunduh produk terkait (0 kredit).
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {entitlements.map((ent) => (
              <div key={ent.id} className="rounded-lg border border-border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{ent.product.name}</span>
                  <Badge variant="success">
                    Sisa {ent.quotaTotal - ent.quotaUsed}/{ent.quotaTotal}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {ent.bundlePurchase.bundle.name}
                  {ent.expiresAt
                    ? ` · s/d ${new Date(ent.expiresAt).toLocaleDateString('id-ID')}`
                    : ''}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {bundles.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Paket Bundling Hemat</CardTitle>
            <CardDescription>
              Beli paket kuota unduhan dengan saldo kredit atau QRIS langsung.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMsg && <p className="text-sm text-destructive">{errorMsg}</p>}
            {qrisPreview && (
              <div className="rounded-xl border border-primary/25 bg-primary-soft/20 p-4 text-sm space-y-2">
                <p className="font-semibold">
                  Tagihan QRIS Paket ({qrisPreview.orderId}) — Rp
                  {qrisPreview.totalAmount.toLocaleString('id-ID')}
                </p>
                {qrisPreview.qrImageUrl && (
                  <img
                    src={qrisPreview.qrImageUrl}
                    alt="QRIS Paket"
                    className="h-44 w-44 rounded-lg border bg-white p-2"
                  />
                )}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {bundles.map((b) => (
                <div key={b.id} className="flex flex-col justify-between rounded-xl border p-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-semibold">{b.name}</h4>
                        {b.description && (
                          <p className="text-xs text-muted-foreground">{b.description}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{b.priceCredits} kredit</p>
                        <p className="text-xs text-muted-foreground">
                          Rp{b.priceRupiah.toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {b.items.map((item) => (
                        <li key={item.id}>
                          • {item.product.name}: {item.quota}x unduhan
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      disabled={purchaseMutation.isPending}
                      onClick={() =>
                        purchaseMutation.mutate({ bundleId: b.id, paymentMethod: 'WALLET' })
                      }
                    >
                      <Wallet className="mr-1.5 h-3.5 w-3.5" /> Saldo
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={purchaseMutation.isPending}
                      onClick={() =>
                        purchaseMutation.mutate({ bundleId: b.id, paymentMethod: 'QRIS' })
                      }
                    >
                      <QrCode className="mr-1.5 h-3.5 w-3.5" /> QRIS
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
