import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, DailyRewardSetting } from '@/types/api';

interface RewardForm {
  isActive: boolean;
  credits: string;
  streakCycleDays: string;
  streakBonusCredits: string;
}

export function DailyRewardSection() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<RewardForm>({
    isActive: false,
    credits: '0',
    streakCycleDays: '7',
    streakBonusCredits: '0',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['daily-reward-settings'],
    queryFn: async () =>
      (await api.get<ApiResponse<DailyRewardSetting>>('/rewards/admin/daily')).data.data,
  });

  useEffect(() => {
    if (data) {
      setForm({
        isActive: data.isActive,
        credits: String(data.credits),
        streakCycleDays: String(data.streakCycleDays),
        streakBonusCredits: String(data.streakBonusCredits),
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await api.put<ApiResponse<DailyRewardSetting>>('/rewards/admin/daily', {
          isActive: form.isActive,
          credits: Number(form.credits),
          streakCycleDays: Number(form.streakCycleDays),
          streakBonusCredits: Number(form.streakBonusCredits),
        })
      ).data.data,
    onSuccess: async (setting) => {
      await Promise.all([
        queryClient.setQueryData(['daily-reward-settings'], setting),
        queryClient.invalidateQueries({ queryKey: ['daily-reward-status'] }),
      ]);
      setFormError(null);
    },
    onError: (saveError) =>
      setFormError(getApiErrorMessage(saveError, 'Gagal menyimpan pengaturan.')),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Konfigurasi check-in</CardTitle>
        <CardDescription>
          Pengguna dapat klaim sekali per hari. Streak reset jika melewatkan satu hari.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isError ? (
          <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
            {getApiErrorMessage(error, 'Gagal memuat pengaturan.')}
          </div>
        ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setFormError(null);
            saveMutation.mutate();
          }}
          className="space-y-5"
        >
          {formError && (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {formError}
            </div>
          )}
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/80 bg-muted/30 p-4 text-sm transition-colors hover:bg-accent/40">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
            />
            <span className="font-medium text-foreground">Aktifkan hadiah harian</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="reward-credits">
                <CalendarCheck className="mr-1 inline h-4 w-4" /> Kredit per hari
              </Label>
              <Input
                id="reward-credits"
                type="number"
                min="0"
                step="1"
                value={form.credits}
                onChange={(event) => setForm({ ...form, credits: event.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reward-cycle">Siklus streak (hari)</Label>
              <Input
                id="reward-cycle"
                type="number"
                min="1"
                max="365"
                step="1"
                value={form.streakCycleDays}
                onChange={(event) =>
                  setForm({ ...form, streakCycleDays: event.target.value })
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                Contoh: 7 berarti bonus diberikan setiap hari ke-7 beruntun.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reward-streak-bonus">Bonus streak (kredit)</Label>
              <Input
                id="reward-streak-bonus"
                type="number"
                min="0"
                step="1"
                value={form.streakBonusCredits}
                onChange={(event) =>
                  setForm({ ...form, streakBonusCredits: event.target.value })
                }
                required
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={saveMutation.isPending || isLoading}>
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan pengaturan'}
            </Button>
            {saveMutation.isSuccess && (
              <span role="status" className="text-sm text-success-text">
                Pengaturan tersimpan.
              </span>
            )}
          </div>
        </form>
        )}
      </CardContent>
    </Card>
  );
}
