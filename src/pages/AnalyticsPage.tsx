import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BarChart3,
  Coins,
  CreditCard,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api, getApiErrorMessage } from '@/lib/api';
import type { AnalyticsOverview, AnalyticsRange, ApiResponse } from '@/types/api';

function formatIDR(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: '7d', label: '7 Hari' },
  { value: '30d', label: '30 Hari' },
  { value: '90d', label: '90 Hari' },
  { value: 'all', label: 'Semua' },
];

export function AnalyticsPage() {
  const [range, setRange] = useState<AnalyticsRange>('30d');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['analytics', 'overview', range],
    queryFn: async () => {
      const res = await api.get<ApiResponse<AnalyticsOverview>>('/analytics/overview', {
        params: { range },
      });
      return res.data.data;
    },
  });

  const maxDaily = Math.max(1, ...(data?.dailyRevenue.map((d) => d.amount) ?? [1]));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Performa & Pemasukan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ringkasan omzet QRIS, pemakaian kredit, dan performa akuisisi.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border bg-background p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRange(opt.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                range === opt.value
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Memuat data performa…
        </div>
      ) : isError ? (
        <div className="rounded-md bg-destructive/10 p-4 text-sm text-destructive">
          {getApiErrorMessage(error, 'Gagal memuat data performa.')}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.scope === 'admin' ? (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Omzet QRIS (Cash In)</CardTitle>
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{formatIDR(data.summary.qrisRevenue)}</div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {data.summary.paidTopupCount} transaksi sukses · Rata-rata{' '}
                    {formatIDR(data.summary.averageTopup)}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Komisi Diperoleh</CardTitle>
                  <Coins className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {data.summary.referralBonusCredits.toLocaleString('id-ID')} kredit
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Dari {data.summary.ordersCount} transaksi referral
                  </p>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Pemakaian Kredit</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.summary.creditsUsed.toLocaleString('id-ID')}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.summary.ordersCount} unduhan berhasil
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  {data.scope === 'admin' ? 'Konversi Top-Up' : 'Referral Baru'}
                </CardTitle>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.scope === 'admin'
                    ? `${data.summary.conversionRate}%`
                    : data.summary.newUsersCount}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.scope === 'admin'
                    ? `${data.summary.pendingTopupCount} tagihan masih pending`
                    : 'Pengguna terdaftar dari link Anda'}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  {data.scope === 'admin' ? 'Pengguna & Komisi' : 'Transaksi Referral'}
                </CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {data.scope === 'admin'
                    ? data.summary.newUsersCount
                    : data.summary.payingUsersCount}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.scope === 'admin'
                    ? `${data.summary.payingUsersCount} user bayar · Bonus referral ${data.summary.referralBonusCredits.toLocaleString('id-ID')} kredit`
                    : 'Total order menghasilkan komisi'}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  {data.scope === 'admin' ? 'Tren Pemasukan QRIS Harian' : 'Tren Komisi Harian'}
                </CardTitle>
                <CardDescription>14 hari aktif terakhir dalam periode terpilih.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.dailyRevenue.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada data pemasukan pada periode ini.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.dailyRevenue.map((day) => {
                      const pct = Math.max(6, Math.round((day.amount / maxDaily) * 100));
                      return (
                        <div key={day.date} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium">{day.date}</span>
                            <span className="text-muted-foreground">
                              {data.scope === 'admin'
                                ? `${formatIDR(day.amount)} (${day.count}x)`
                                : `${day.amount.toLocaleString('id-ID')} kredit (${day.count}x)`}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {data.scope === 'admin' && (
              <Card>
                <CardHeader>
                  <CardTitle>Platform Terlaris</CardTitle>
                  <CardDescription>Sumber unduhan dengan transaksi terbanyak.</CardDescription>
                </CardHeader>
                <CardContent>
                  {data.topSources.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Belum ada unduhan berhasil.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {data.topSources.map((src) => (
                        <div
                          key={src.source}
                          className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
                        >
                          <div>
                            <p className="text-sm font-medium capitalize">{src.source}</p>
                            <p className="text-xs text-muted-foreground">
                              {src.ordersCount} unduhan
                            </p>
                          </div>
                          <Badge variant="secondary">
                            {src.creditsUsed.toLocaleString('id-ID')} kredit
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
