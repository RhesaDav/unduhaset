import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ListFilter, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import type { ApiResponse, PublicProductList } from '@/types/api';
import { cn } from '@/lib/utils';

interface PublicProductPriceListProps {
  id?: string;
  triggerLabel?: string;
  triggerClassName?: string;
  modalTitle?: string;
  modalDescription?: string;
}

type PriceSort = 'asc' | 'desc';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function PublicProductPriceList({
  id,
  triggerLabel = 'Lihat daftar harga',
  triggerClassName,
  modalTitle = 'Daftar harga produk',
  modalDescription = 'Cari produk, pilih kategori, lalu urutkan harga sesuai kebutuhan.',
}: PublicProductPriceListProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [sort, setSort] = useState<PriceSort>('asc');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-product-prices'],
    queryFn: async () =>
      (await api.get<ApiResponse<PublicProductList>>('/products/public')).data.data,
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });

  const products = useMemo(() => data?.products ?? [], [data]);
  const rupiahPerCredit = data?.rupiahPerCredit ?? null;
  const categories = useMemo(
    () =>
      Array.from(new Set(products.map((product) => product.category?.name ?? 'Lainnya'))).sort(
        (a, b) => a.localeCompare(b, 'id'),
      ),
    [products],
  );
  const visibleProducts = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('id');
    return products
      .filter(
        (product) =>
          (selectedCategory === 'Semua' ||
            (product.category?.name ?? 'Lainnya') === selectedCategory) &&
          (!term ||
            product.name.toLocaleLowerCase('id').includes(term) ||
            product.providerId.toLocaleLowerCase('id').includes(term) ||
            product.category?.name.toLocaleLowerCase('id').includes(term)),
      )
      .sort((a, b) =>
        sort === 'asc' ? a.priceCredits - b.priceCredits : b.priceCredits - a.priceCredits,
      );
  }, [products, query, selectedCategory, sort]);

  return (
    <div id={id}>
      <Button
        type="button"
        variant="outline"
        className={cn(triggerClassName)}
        onClick={() => setOpen(true)}
      >
        <ListFilter className="h-4 w-4" />
        {triggerLabel}
      </Button>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={modalTitle}
        description={modalDescription}
        className="max-h-[88dvh] max-w-2xl overflow-hidden p-0 sm:max-h-[85dvh]"
        headerClassName="px-5 pt-5 sm:px-6 sm:pt-6"
      >
        <div className="flex max-h-[calc(88dvh-5rem)] flex-col sm:max-h-[calc(85dvh-5rem)]">
          <div className="space-y-4 border-b border-border px-5 pb-4 sm:px-6">
            {rupiahPerCredit !== null && (
              <p className="text-xs text-muted-foreground">
                1 kredit = {formatRupiah(rupiahPerCredit)}
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Cari produk, sumber, atau kategori</span>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari produk…"
                  className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <div className="flex shrink-0 rounded-xl border border-border bg-background p-1">
                <button
                  type="button"
                  aria-pressed={sort === 'asc'}
                  onClick={() => setSort('asc')}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    sort === 'asc'
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <ArrowUpNarrowWide className="h-3.5 w-3.5" />
                  Termurah
                </button>
                <button
                  type="button"
                  aria-pressed={sort === 'desc'}
                  onClick={() => setSort('desc')}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    sort === 'desc'
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <ArrowDownWideNarrow className="h-3.5 w-3.5" />
                  Termahal
                </button>
              </div>
            </div>
            {!isLoading && !isError && products.length > 0 && (
              <div
                className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
                aria-label="Filter kategori"
              >
                {['Semua', ...categories].map((category) => {
                  const selected = selectedCategory === category;
                  const count =
                    category === 'Semua'
                      ? products.length
                      : products.filter(
                          (product) => (product.category?.name ?? 'Lainnya') === category,
                        ).length;
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedCategory(category)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                      }`}
                    >
                      {category} <span className="opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-2 sm:px-6">
            {isLoading ? (
              <div className="space-y-1 py-2" aria-label="Memuat daftar harga">
                {Array.from({ length: 7 }).map((_, index) => (
                  <div key={index} className="h-14 animate-pulse rounded-lg bg-muted/60" />
                ))}
              </div>
            ) : isError ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Daftar harga belum dapat dimuat. Silakan coba lagi.
              </p>
            ) : products.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Belum ada produk aktif.
              </p>
            ) : visibleProducts.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Tidak ada produk yang cocok dengan pencarian ini.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {visibleProducts.map((product) => (
                  <li
                    key={product.id}
                    className="flex min-h-16 items-center justify-between gap-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {product.category?.name ?? 'Lainnya'}
                        <span className="mx-1.5 text-border">·</span>
                        {product.providerId}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums text-foreground">
                        {product.priceCredits.toLocaleString('id-ID')} kredit
                      </p>
                      {rupiahPerCredit !== null && (
                        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                          {formatRupiah(product.priceCredits * rupiahPerCredit)}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!isLoading && !isError && products.length > 0 && (
            <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground sm:px-6">
              Menampilkan {visibleProducts.length} dari {products.length} produk
              {rupiahPerCredit === null && ' · Harga ditampilkan dalam kredit'}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
