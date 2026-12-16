import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Gift, Percent, TicketPercent } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import type {
  ApiResponse,
  ClaimedDownloadPromo,
  ClaimedDownloadPromoList,
  ClaimDownloadPromoResult,
} from '@/types/api';

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value));
}

function benefitLabel(promo: ClaimedDownloadPromo) {
  return promo.type === 'PRODUCT_FREE' ? 'Gratis' : `Diskon ${promo.value}%`;
}

/**
 * Download promos the member (and merchant, who shares member permissions) has
 * already claimed. A promo only appears after the user types its code, so codes
 * never leak to everyone. Once claimed it applies automatically at checkout.
 */
export function DownloadPromoSummary({ onClaimed }: { onClaimed?: () => void }) {
  const queryClient = useQueryClient();
  const [claimOpen, setClaimOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['download-promos'],
    queryFn: async () =>
      (await api.get<ApiResponse<ClaimedDownloadPromoList>>('/promos/downloads')).data.data,
    staleTime: 60 * 1000,
  });

  const claimMutation = useMutation({
    mutationFn: async (code: string) =>
      (
        await api.post<ApiResponse<ClaimDownloadPromoResult>>('/promos/downloads/claim', {
          code,
        })
      ).data.data,
    onSuccess: async (result) => {
      setCodeInput('');
      setMessage({
        type: 'success',
        text: result.alreadyClaimed
          ? `Kode ${result.promo.code} sudah ada di akun Anda.`
          : `Kode ${result.promo.code} berhasil diklaim. Promo otomatis berlaku saat Anda mengunduh produknya.`,
      });
      setClaimOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['download-promos'] });
      onClaimed?.();
    },
    onError: (error) =>
      setMessage({
        type: 'error',
        text: getApiErrorMessage(error, 'Kode promo tidak bisa diklaim.'),
      }),
  });

  const handleClaim = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = codeInput.trim();
    if (!code) {
      setMessage({ type: 'error', text: 'Masukkan kode promo terlebih dahulu.' });
      return;
    }
    setMessage(null);
    claimMutation.mutate(code);
  };

  const promos = data?.promos ?? [];

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Promo unduhan
          </p>
          <h3 className="mt-0.5 text-base font-semibold tracking-tight text-foreground">
            {promos.length > 0 ? 'Promo untuk akun Anda' : 'Punya kode promo?'}
          </h3>
        </div>
        {promos.length > 0 && (
          <Badge variant="success" className="shrink-0 gap-1">
            <Gift className="h-3.5 w-3.5" />
            {promos.length}
          </Badge>
        )}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {promos.length > 0
          ? 'Promo di bawah sudah aktif di akun Anda dan otomatis terpakai saat mengunduh produk yang sesuai.'
          : 'Punya kode promo dari admin? Klaim dulu, lalu promo otomatis terpakai saat Anda mengunduh.'}
      </p>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => {
          setCodeInput('');
          setMessage(null);
          setClaimOpen(true);
        }}
      >
        <TicketPercent className="h-4 w-4" />
        Klaim kode promo
      </Button>

      {message && (
        <p
          role="status"
          aria-live="polite"
          className={
            message.type === 'error'
              ? 'mt-3 rounded-lg border border-error/20 bg-error-soft p-2.5 text-xs text-error-text'
              : 'mt-3 flex items-start gap-1.5 rounded-lg border border-success/20 bg-success-soft p-2.5 text-xs text-success-text'
          }
        >
          {message.type === 'success' && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
          {message.text}
        </p>
      )}

      {isLoading ? (
        <Skeleton className="mt-3 h-16 w-full rounded-lg" />
      ) : (
        promos.length > 0 && (
          <ul className="mt-3 space-y-2">
            {promos.map((promo) => (
              <li key={promo.id} className="rounded-lg border border-border bg-background/60 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-sm font-medium text-foreground">
                    {promo.product.name}
                  </p>
                  <Badge
                    variant={promo.type === 'PRODUCT_FREE' ? 'success' : 'warning'}
                    className="shrink-0 gap-1"
                  >
                    <Percent className="h-3 w-3" />
                    {benefitLabel(promo)}
                  </Badge>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold tracking-wide text-foreground">
                    {promo.code}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Sisa {promo.remainingUses}x untuk akun Anda
                  </span>
                </div>
                {promo.expiresAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Berlaku s/d {formatDate(promo.expiresAt)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )
      )}

      <Modal
        open={claimOpen}
        onOpenChange={(next) => {
          setClaimOpen(next);
          if (!next) setMessage(null);
        }}
        title="Klaim kode promo"
        description="Masukkan kode promo unduhan dari admin. Setelah diklaim, promo otomatis berlaku saat Anda mengunduh produk yang sesuai."
      >
        <form onSubmit={handleClaim} className="space-y-4">
          <div className="relative">
            <TicketPercent
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={codeInput}
              onChange={(event) => {
                setCodeInput(event.target.value.toUpperCase());
                setMessage(null);
              }}
              placeholder="Contoh: GRATISFLY"
              aria-label="Kode promo unduhan"
              className="pl-9 font-mono uppercase"
              maxLength={40}
              autoFocus
            />
          </div>
          {message?.type === 'error' && (
            <p role="alert" className="text-sm text-error-text">
              {message.text}
            </p>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Kode hanya bisa diklaim untuk produk yang ditentukan admin. Tanpa kode, harga normal
            berlaku.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setClaimOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={!codeInput.trim() || claimMutation.isPending}>
              {claimMutation.isPending ? 'Mengklaim…' : 'Klaim promo'}
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
