import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { PaginationMeta } from '@/types/api';

interface PaginationProps {
  meta: PaginationMeta | undefined;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export function Pagination({
  meta,
  itemLabel = 'data',
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  if (!meta || meta.total === 0) return null;

  const firstItem = (meta.page - 1) * meta.limit + 1;
  const lastItem = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="flex flex-col gap-3 border-t border-border/70 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-muted-foreground" aria-live="polite">
        Menampilkan{' '}
        <span className="font-medium text-foreground">
          {firstItem}–{lastItem}
        </span>{' '}
        dari{' '}
        <span className="font-medium text-foreground">{meta.total.toLocaleString('id-ID')}</span>{' '}
        {itemLabel}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {onPageSizeChange && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Baris per halaman
            <Select
              className="h-8 w-[4.5rem] px-2 text-xs"
              value={String(meta.limit)}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              aria-label="Baris per halaman"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </Select>
          </label>
        )}
        <span className="text-xs text-muted-foreground">
          Halaman {meta.page} dari {meta.totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={meta.page <= 1}
            onClick={() => onPageChange(meta.page - 1)}
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" /> Sebelumnya
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={meta.page >= meta.totalPages}
            onClick={() => onPageChange(meta.page + 1)}
            aria-label="Halaman berikutnya"
          >
            Berikutnya <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
