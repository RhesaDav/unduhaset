import { ArrowDownCircle, Wallet as WalletIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

interface BalanceCardProps {
  balance?: number;
  rupiahPerCredit?: number | null;
  loading?: boolean;
}

export function BalanceCard({ balance, rupiahPerCredit, loading }: BalanceCardProps) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-primary p-5 text-primary-foreground shadow-md shadow-primary/20">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15 blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -left-10 h-32 w-32 rounded-full bg-white/10 blur-2xl"
      />
      <div className="relative flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-foreground/80">
          <WalletIcon className="h-3.5 w-3.5" />
          Saldo kredit
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[0.7rem] font-medium text-primary-foreground/85">
          <ArrowDownCircle className="h-3 w-3" />
          Top up QRIS
        </span>
      </div>
      <div className="relative mt-3">
        {loading ? (
          <Skeleton className="h-9 w-32 bg-white/25" />
        ) : (
          <p className="text-3xl font-bold tracking-tight tabular-nums">
            {balance?.toLocaleString('id-ID') ?? '—'}
          </p>
        )}
        <p className="mt-1 text-xs text-primary-foreground/75">
          {rupiahPerCredit
            ? `1 kredit ≈ ${formatRupiah(rupiahPerCredit)}`
            : 'Nilai Rupiah per kredit belum diatur'}
        </p>
      </div>
    </div>
  );
}
