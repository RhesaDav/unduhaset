import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface StatCardProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'error';
}

const toneStyles: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'bg-secondary text-secondary-foreground',
  primary: 'bg-primary-soft text-primary-soft-foreground',
  success: 'bg-success-soft text-success-text',
  warning: 'bg-warning-soft text-warning-text',
  error: 'bg-error-soft text-error-text',
};

export const StatCard = forwardRef<HTMLDivElement, StatCardProps>(
  ({ className, label, value, hint, icon, tone = 'default', ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'group relative overflow-hidden rounded-xl border border-border/80 bg-card p-5 shadow-xs transition-shadow hover:shadow-md',
        className,
      )}
      {...props}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="text-2xl font-bold tracking-tight text-foreground">{value}</p>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        {icon && (
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
              toneStyles[tone],
            )}
          >
            {icon}
          </span>
        )}
      </div>
    </div>
  ),
);
StatCard.displayName = 'StatCard';
