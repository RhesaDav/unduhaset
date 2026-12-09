import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Check, Flame, Loader2 } from 'lucide-react';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ApiResponse, DailyRewardClaimResult, DailyRewardStatus } from '@/types/api';

const MAX_DOTS = 14;

export function DailyRewardBanner() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['daily-reward-status'],
    queryFn: async () =>
      (await api.get<ApiResponse<DailyRewardStatus>>('/rewards/daily/status')).data.data,
  });
  const claimMutation = useMutation({
    mutationFn: async () =>
      (await api.post<ApiResponse<DailyRewardClaimResult>>('/rewards/daily/claim')).data.data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['daily-reward-status'] }),
        queryClient.invalidateQueries({ queryKey: ['wallet'] }),
      ]);
    },
  });

  if (!data?.isActive) return null;

  const claimed = Boolean(data.todayClaim);
  const streak = data.todayClaim?.streak ?? data.streak;
  const cycleDays = data.streakCycleDays;
  const cyclePosition = streak % cycleDays;
  const filledDots = cyclePosition === 0 && streak > 0 ? cycleDays : cyclePosition;
  const showDots = cycleDays <= MAX_DOTS;
  const nextIsBonus = !claimed && (streak + 1) % cycleDays === 0;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-indigo-600 to-fuchsia-600 p-5 text-white shadow-lg shadow-primary/25 sm:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-fuchsia-400/20 blur-3xl"
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <Flame className="h-6 w-6 text-amber-300" />
            {streak > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[0.65rem] font-bold text-amber-950">
                {streak}
              </span>
            )}
          </span>
          <div>
            <p className="text-base font-bold tracking-tight">Check-in harian</p>
            <p className="mt-0.5 text-sm text-white/75">
              {claimed
                ? `Hari ini sudah diklaim +${data.todayClaim!.credits.toLocaleString('id-ID')} kredit. Sampai jumpa besok!`
                : `Klaim ${data.nextRewardCredits.toLocaleString('id-ID')} kredit setiap hari.`}
            </p>
            {showDots && (
              <div className="mt-2.5 flex items-center gap-1.5">
                {Array.from({ length: cycleDays }).map((_, index) => {
                  const filled = index < filledDots;
                  const isNextBonus = !claimed && index === filledDots && nextIsBonus;
                  return (
                    <span
                      key={index}
                      title={index === cycleDays - 1 ? `Bonus +${data.streakBonusCredits} kredit` : undefined}
                      className={cn(
                        'h-2 rounded-full transition-all',
                        filled
                          ? 'w-4 bg-amber-300'
                          : isNextBonus
                            ? 'w-4 bg-white/40 ring-2 ring-amber-300/70'
                            : 'w-2 bg-white/25',
                      )}
                    />
                  );
                })}
                <span className="ml-2 text-[0.7rem] font-medium text-white/70">
                  {streak > 0 ? `hari ke-${((streak - 1) % cycleDays) + 1} dari ${cycleDays}` : `bonus tiap ${cycleDays} hari`}
                </span>
              </div>
            )}
            {!showDots && streak > 0 && (
              <p className="mt-1.5 text-xs text-white/70">
                Streak {streak} hari · bonus +{data.streakBonusCredits.toLocaleString('id-ID')} kredit
                tiap {cycleDays} hari
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 self-start lg:self-center">
          {claimed ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/25">
              <Check className="h-4 w-4 text-emerald-300" />
              Sudah diklaim
            </span>
          ) : (
            <button
              type="button"
              disabled={!data.canClaim || claimMutation.isPending}
              onClick={() => claimMutation.mutate()}
              className="group inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-primary shadow-md transition-all hover:bg-amber-50 hover:shadow-lg active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {claimMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Mengklaim…
                </>
              ) : (
                <>
                  <CalendarCheck className="h-4 w-4 transition-transform group-hover:-rotate-12" />
                  Klaim +{data.nextRewardCredits.toLocaleString('id-ID')}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {claimMutation.isError && (
        <p className="relative mt-3 text-xs text-amber-200">
          {getApiErrorMessage(claimMutation.error, 'Gagal mengklaim hadiah.')}
        </p>
      )}
    </div>
  );
}
