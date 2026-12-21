import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Coins, QrCode, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { TopupTransaction, WalletTransaction } from '@/types/api';

const PAGE_SIZE = 8;

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function statusMeta(status: TopupTransaction['status']) {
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

interface WalletHistoryProps {
  transactions: WalletTransaction[];
  topups: TopupTransaction[];
  topupsLoading: boolean;
  topupsError: boolean;
  retryTopups: () => void;
  cancelTopup: (id: string) => void;
  cancelling: boolean;
  cancellingId?: string;
}

export function WalletHistory(props: WalletHistoryProps) {
  const { transactions, topups, topupsLoading, topupsError } = props;
  const [tab, setTab] = useState<'transactions' | 'topups'>('transactions');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const query = search.trim().toLocaleLowerCase('id-ID');
  const filteredTransactions = useMemo(
    () =>
      transactions.filter((item) => {
        const matchesType =
          filter === 'all' || (filter === 'in' ? item.amount >= 0 : item.amount < 0);
        return (
          matchesType &&
          (!query ||
            [item.note, item.type, dateLabel(item.createdAt)].some((value) =>
              value?.toLocaleLowerCase('id-ID').includes(query),
            ))
        );
      }),
    [transactions, filter, query],
  );
  const filteredTopups = useMemo(
    () =>
      topups.filter(
        (item) =>
          (filter === 'all' || item.status === filter) &&
          (!query ||
            [item.orderId, item.promoCode?.code, dateLabel(item.createdAt)].some((value) =>
              value?.toLocaleLowerCase('id-ID').includes(query),
            )),
      ),
    [topups, filter, query],
  );
  const count = tab === 'transactions' ? filteredTransactions.length : filteredTopups.length;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * PAGE_SIZE;

  function changeTab(next: 'transactions' | 'topups') {
    setTab(next);
    setSearch('');
    setFilter('all');
    setPage(1);
  }

  return (
    <Card>
      <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-lg">Riwayat dompet</CardTitle>
          <CardDescription>
            {tab === 'transactions'
              ? 'Mutasi kredit terbaru (maksimal 50).'
              : 'Tagihan QRIS terbaru (maksimal 25).'}
          </CardDescription>
        </div>
        <div
          role="group"
          aria-label="Jenis riwayat"
          className="grid grid-cols-2 rounded-lg border border-border bg-muted/40 p-1"
        >
          {(['transactions', 'topups'] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={tab === item}
              onClick={() => changeTab(item)}
              className={`rounded-md px-3 py-2 text-sm font-medium ${tab === item ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {item === 'transactions' ? 'Transaksi' : 'Top up QRIS'}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Cari riwayat"
              placeholder={
                tab === 'transactions'
                  ? 'Cari keterangan transaksi…'
                  : 'Cari ID tagihan atau promo…'
              }
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            aria-label="Filter riwayat"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua {tab === 'transactions' ? 'transaksi' : 'status'}</option>
            {tab === 'transactions' ? (
              <>
                <option value="in">Kredit masuk</option>
                <option value="out">Kredit keluar</option>
              </>
            ) : (
              <>
                <option value="PAID">Lunas</option>
                <option value="PENDING">Menunggu bayar</option>
                <option value="EXPIRED">Kedaluwarsa</option>
                <option value="CANCELLED">Dibatalkan</option>
              </>
            )}
          </Select>
        </div>
        {tab === 'topups' && topupsLoading ? (
          <div role="status" aria-label="Memuat riwayat" className="space-y-3">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : tab === 'topups' && topupsError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-lg bg-error-soft p-4 text-sm text-error-text"
          >
            Riwayat top up gagal dimuat.{' '}
            <Button variant="outline" onClick={props.retryTopups}>
              Coba lagi
            </Button>
          </div>
        ) : count === 0 ? (
          <EmptyState
            icon={
              tab === 'transactions' ? (
                <Coins className="h-5 w-5" />
              ) : (
                <QrCode className="h-5 w-5" />
              )
            }
            title={query || filter !== 'all' ? 'Tidak ada hasil yang cocok' : 'Belum ada riwayat'}
            description={
              query || filter !== 'all'
                ? 'Coba kata pencarian atau filter lain.'
                : 'Aktivitas dompet akan muncul di sini.'
            }
          />
        ) : (
          <div className="divide-y divide-border/70 rounded-xl border border-border/70 px-4">
            {tab === 'transactions'
              ? filteredTransactions.slice(start, start + PAGE_SIZE).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.amount >= 0 ? 'bg-success-soft text-success-text' : 'bg-primary-soft text-primary-soft-foreground'}`}
                      >
                        {item.amount >= 0 ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold">
                          {item.note || item.type.replace(/_/g, ' ')}
                        </p>
                        <p className="text-sm text-muted-foreground">{dateLabel(item.createdAt)}</p>
                      </div>
                    </div>
                    <div className="ml-auto text-right tabular-nums">
                      <p
                        className={`font-semibold ${item.amount >= 0 ? 'text-success-text' : 'text-foreground'}`}
                      >
                        {item.amount > 0 ? '+' : ''}
                        {item.amount.toLocaleString('id-ID')} kredit
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Saldo {item.balanceAfter.toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                ))
              : filteredTopups.slice(start, start + PAGE_SIZE).map((item) => {
                  const meta = statusMeta(item.status);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="break-all font-mono text-sm font-semibold">{item.orderId}</p>
                        <p className="text-sm text-muted-foreground">
                          {dateLabel(item.createdAt)}
                          {item.promoCode && ` · ${item.promoCode.code}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="text-sm tabular-nums">
                          <p className="font-semibold">
                            {item.credits.toLocaleString('id-ID')} kredit
                          </p>
                          <p className="text-muted-foreground">
                            Rp{item.totalAmount.toLocaleString('id-ID')}
                          </p>
                        </div>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        {item.status === 'PENDING' && (
                          <>
                            <Button
                              variant="ghost"
                              disabled={props.cancelling}
                              onClick={() => props.cancelTopup(item.id)}
                            >
                              {props.cancelling && props.cancellingId === item.id
                                ? 'Membatalkan…'
                                : 'Batalkan'}
                            </Button>
                            <Button asChild variant="outline">
                              <Link to={`/wallet/pembayaran/topup/${item.id}`}>Lanjutkan</Link>
                            </Button>
                          </>
                        )}
                        {item.status !== 'PENDING' && item.qrImageUrl && (
                          <Button asChild variant="ghost">
                            <Link to={`/wallet/pembayaran/topup/${item.id}`}>Lihat tagihan</Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
          </div>
        )}
        {count > 0 && !(tab === 'topups' && (topupsLoading || topupsError)) && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              {start + 1}–{Math.min(start + PAGE_SIZE, count)} dari {count}
            </span>
            {pages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Sebelumnya
                </Button>
                <span>
                  {currentPage}/{pages}
                </span>
                <Button
                  variant="outline"
                  disabled={currentPage === pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
