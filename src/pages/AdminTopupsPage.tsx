import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QrCode, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { ListToolbar } from '@/components/ui/list-toolbar';
import { Select } from '@/components/ui/select';
import { SkeletonRows } from '@/components/ui/skeleton';
import { Table, TableWrap, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, getApiErrorMessage } from '@/lib/api';
import { useClampPage } from '@/hooks/useClampPage';
import { cn } from '@/lib/utils';
import type { AdminTopupItem, ApiResponse, PaginationMeta, TopupStatus } from '@/types/api';

const PAGE_SIZE = 20;

const STATUS_FILTERS: { value: TopupStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'PENDING', label: 'Menunggu bayar' },
  { value: 'PAID', label: 'Lunas' },
  { value: 'EXPIRED', label: 'Kedaluwarsa' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
];

function statusMeta(status: TopupStatus) {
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

function formatDateTime(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function AdminTopupsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [statusFilter, setStatusFilter] = useState<TopupStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'totalAmount' | 'credits'>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const {
    data: topupsRes,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['admin-topups', page, pageSize, statusFilter, search, sortBy, sortDir],
    queryFn: async () =>
      (
        await api.get<ApiResponse<AdminTopupItem[]>>('/wallet/admin/topups', {
          params: {
            page,
            limit: pageSize,
            search,
            status: statusFilter === 'ALL' ? undefined : statusFilter,
            sortBy,
            sortDir,
          },
        })
      ).data,
    refetchInterval: 15_000,
  });

  const topups = topupsRes?.data ?? [];
  const meta = topupsRes?.meta as PaginationMeta | undefined;
  useClampPage(page, setPage, meta?.totalPages);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Riwayat top up"
        description="Monitoring semua tagihan QRIS lintas pengguna untuk rekonsiliasi pembayaran."
      />

      <Card>
        <CardHeader className="gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                <QrCode className="h-4 w-4" />
              </span>
              Tagihan QRIS
            </CardTitle>
            <CardDescription>
              Tagihan pending yang melewati waktu kedaluwarsa otomatis ditandai kedaluwarsa.
            </CardDescription>
          </div>
          <ListToolbar className="w-full">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setSearch(searchInput.trim());
              }}
              className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-7"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Cari order ID, nama, atau email..."
                />
              </div>
              <Button type="submit" variant="outline" aria-label="Cari">
                Cari
              </Button>
            </form>
            <Select
              className="w-full"
              wrapperClassName="min-w-0 sm:col-span-2 lg:col-span-5"
              value={`${sortBy}:${sortDir}`}
              onChange={(event) => {
                setPage(1);
                const [by, dir] = event.target.value.split(':') as [typeof sortBy, typeof sortDir];
                setSortBy(by);
                setSortDir(dir);
              }}
              aria-label="Urutkan"
            >
              <option value="createdAt:desc">Terbaru</option>
              <option value="createdAt:asc">Terlama</option>
              <option value="totalAmount:desc">Total terbesar</option>
              <option value="totalAmount:asc">Total terkecil</option>
              <option value="credits:desc">Kredit terbanyak</option>
              <option value="credits:asc">Kredit tersedikit</option>
            </Select>
            <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 sm:col-span-2 lg:col-span-12">
              {STATUS_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setStatusFilter(filter.value);
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    statusFilter === filter.value
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:border-input hover:text-foreground',
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </ListToolbar>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <SkeletonRows rows={8} />
          ) : isError ? (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {getApiErrorMessage(error, 'Gagal memuat riwayat top up.')}
            </div>
          ) : topups.length ? (
            <>
              <TableWrap>
                <Table>
                  <THead>
                    <TR>
                      <TH>Pengguna</TH>
                      <TH>Order</TH>
                      <TH className="text-right">Kredit</TH>
                      <TH className="text-right">Total bayar</TH>
                      <TH>Status</TH>
                      <TH>Dibuat</TH>
                      <TH>Dibayar</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {topups.map((topup) => {
                      const meta = statusMeta(topup.status);
                      return (
                        <TR key={topup.id}>
                          <TD>
                            <p className="truncate font-medium">{topup.user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {topup.user.email} · {topup.user.role.name}
                            </p>
                          </TD>
                          <TD>
                            <p className="font-mono text-xs">{topup.orderId}</p>
                            {topup.promoCode && (
                              <p className="text-xs text-muted-foreground">
                                promo {topup.promoCode.code}
                                {topup.promoDiscount > 0 &&
                                  ` · −Rp${topup.promoDiscount.toLocaleString('id-ID')}`}
                                {topup.promoBonusCredits > 0 &&
                                  ` · +${topup.promoBonusCredits.toLocaleString('id-ID')} kredit`}
                              </p>
                            )}
                          </TD>
                          <TD className="text-right font-semibold tabular-nums">
                            {topup.credits.toLocaleString('id-ID')}
                          </TD>
                          <TD className="text-right tabular-nums">
                            Rp{topup.totalAmount.toLocaleString('id-ID')}
                          </TD>
                          <TD>
                            <Badge variant={meta.variant}>{meta.label}</Badge>
                          </TD>
                          <TD className="text-xs text-muted-foreground">
                            {formatDateTime(topup.createdAt)}
                          </TD>
                          <TD className="text-xs text-muted-foreground">
                            {formatDateTime(topup.paidAt)}
                          </TD>
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              </TableWrap>
              <Pagination
                meta={meta}
                itemLabel="top up"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPage(1);
                  setPageSize(size);
                }}
              />
            </>
          ) : (
            <EmptyState
              icon={<QrCode className="h-5 w-5" />}
              title="Tidak ada top up"
              description={
                statusFilter === 'ALL' && !search
                  ? 'Belum ada tagihan QRIS yang dibuat.'
                  : 'Tidak ada tagihan yang cocok. Coba ubah kata kunci atau filter status.'
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
