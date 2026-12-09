import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function ListToolbar({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'grid min-w-0 grid-cols-1 items-end gap-3 rounded-xl border border-border/70 bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-12',
        className,
      )}
      {...props}
    />
  );
}
