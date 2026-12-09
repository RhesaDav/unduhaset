import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownToLine, ExternalLink, RefreshCw, History, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { ListToolbar } from '@/components/ui/list-toolbar';
import { Select } from '@/components/ui/select';
import { SkeletonRows } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { useClampPage } from '@/hooks/useClampPage';
import { cn } from '@/lib/utils';
import type { ApiResponse, DownloadOrder, PaginationMeta } from '@/types/api';

const STATUS_LABEL: Record<string, string> = {
  submitting: 'Mengirim pesanan',
  processing: 'Diproses penyedia',
  ready: 'Siap diunduh',
  failed: 'Gagal',
  needs_review: 'Perlu pemeriksaan admin',
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function statusVariant(status: string) {
  if (status === 'ready') return 'success' as const;
  if (status === 'failed') return 'error' as const;
  if (status === 'needs_review') return 'warning' as const;
  return 'secondary' as const;
}

function OrderRow({ order }: { order: DownloadOrder }) {
  const queryClient = useQueryClient();
  const refreshMutation = useMutation({
    mutationFn: async () => api.get<ApiResponse<DownloadOrder>>(`/downloads/orders/${order.id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['download-history'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
        queryClient.invalidateQueries({ queryKey: ['referral-summary'] }),
      ]);
    },
  });
  const label = STATUS_LABEL[order.status] ?? `Status ${order.status}`;

  return (
    <div className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 gap-4">
        {order.thumbnail ? (
          <img
            src={order.thumbnail}
            alt=""
            className="h-16 w-20 shrink-0 rounded-lg border border-border bg-muted object-cover"
          />
        ) : (
          <div className="h-16 w-20 shrink-0 rounded-lg border border-border bg-muted" />
        )}
        <div className="min-w-0 space-y-1">
          <p className="line-clamp-2 font-semibold text-foreground">{order.title}</p>
          <p className="text-xs capitalize text-muted-foreground">
            {order.source} · {order.optionDescription}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatDate(order.createdAt)} · {order.priceCredits.toLocaleString('id-ID')} kredit
            {order.priceRupiah !== null && ` (${formatRupiah(order.priceRupiah)})`}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant={statusVariant(order.status)}>{label}</Badge>
            {order.isDuplicated && (
              <Badge variant="outline">Tugas provider duplikat · kredit dikembalikan</Badge>
            )}
            {order.providerStatus !== null && order.status !== 'ready' && (
              <span className="text-xs text-muted-foreground">
                Kode provider: {order.providerStatus}
              </span>
            )}
          </div>
          {order.failureMessage && order.status === 'failed' && (
            <p className="text-xs text-error-text">{order.failureMessage}</p>
          )}
          {order.status === 'needs_review' && (
            <p className="text-xs text-warning-text">
              Status provider belum pasti. Kredit ditahan sampai admin memeriksa riwayat provider.
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
        {order.status === 'processing' && (
          <Button
            size="sm"
            variant="outline"
            disabled={refreshMutation.isPending}
            onClick={() => refreshMutation.mutate()}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', refreshMutation.isPending && 'animate-spin')} />
            Perbarui status
          </Button>
        )}
        {order.output?.map((file, index) => (
          <a
            key={`${file.url}-${index}`}
            href={file.url}
            target="_blank"
            rel="noreferrer"
            download
            className={cn(buttonVariants({ size: 'sm' }))}
          >
            <ArrowDownToLine className="h-4 w-4" /> Unduh {file.ext.toUpperCase()}
          </a>
        ))}
        <a
          href={order.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          Tautan sumber <ExternalLink className="h-3 w-3" />
        </a>
        {refreshMutation.isError && (
          <p className="w-full text-xs text-error-text">
            {getApiErrorMessage(refreshMutation.error, 'Gagal memeriksa status.')}
          </p>
        )}
      </div>
    </div>
  );
}

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  { value: 'submitting', label: 'Mengirim pesanan' },
  { value: 'processing', label: 'Diproses penyedia' },
  { value: 'ready', label: 'Siap diunduh' },
  { value: 'failed', label: 'Gagal' },
  { value: 'needs_review', label: 'Perlu pemeriksaan admin' },
];

export function DownloadHistoryPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'priceCredits'>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const {
    data: ordersRes,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['download-history', page, pageSize, search, statusFilter, sortBy, sortDir],
    queryFn: async () =>
      (
        await api.get<ApiResponse<DownloadOrder[]>>('/downloads/orders', {
          params: {
            page,
            limit: pageSize,
            search,
            status: statusFilter || undefined,
            sortBy,
            sortDir,
          },
        })
      ).data,
  });

  const orders = ordersRes?.data ?? [];
  const meta = ordersRes?.meta as PaginationMeta | undefined;
  useClampPage(page, setPage, meta?.totalPages);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Aktivitas"
        title="Riwayat unduhan"
        description="Pantau status pesanan dan ambil kembali aset yang sudah siap diunduh."
      />

      <Card>
        <CardHeader className="gap-3">
          <div>
            <CardTitle>Pesanan</CardTitle>
            <CardDescription>
              Periksa kembali status jika penyedia masih memproses unduhan.
            </CardDescription>
          </div>
          <ListToolbar className="w-full">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setSearch(searchInput.trim());
              }}
              className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-6"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Cari judul atau sumber..."
                />
              </div>
              <Button type="submit" variant="outline" aria-label="Cari">
                Cari
              </Button>
            </form>
            <div className="grid min-w-0 grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2 lg:col-span-6">
              <Select
                className="w-full"
                value={statusFilter}
                onChange={(event) => {
                  setPage(1);
                  setStatusFilter(event.target.value);
                }}
                aria-label="Filter status"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <Select
                className="w-full"
                value={`${sortBy}:${sortDir}`}
                onChange={(event) => {
                  setPage(1);
                  const [by, dir] = event.target.value.split(':') as [
                    typeof sortBy,
                    typeof sortDir,
                  ];
                  setSortBy(by);
                  setSortDir(dir);
                }}
                aria-label="Urutkan"
              >
                <option value="createdAt:desc">Terbaru</option>
                <option value="createdAt:asc">Terlama</option>
                <option value="priceCredits:desc">Harga tertinggi</option>
                <option value="priceCredits:asc">Harga terendah</option>
              </Select>
            </div>
          </ListToolbar>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <SkeletonRows rows={4} />
          ) : isError ? (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {getApiErrorMessage(error, 'Gagal memuat riwayat.')}
            </div>
          ) : orders.length ? (
            <>
              <div className="divide-y divide-border/70">
                {orders.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </div>
              <div className="pt-4">
                <Pagination
                  meta={meta}
                  itemLabel="pesanan"
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPage(1);
                    setPageSize(size);
                  }}
                />
              </div>
            </>
          ) : (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title={search || statusFilter ? 'Tidak ada pesanan yang cocok' : 'Belum ada pesanan'}
              description={
                search || statusFilter
                  ? 'Tidak ada pesanan yang cocok dengan filter.'
                  : 'Tautkan aset dari halaman Unduh aset untuk memulai.'
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
