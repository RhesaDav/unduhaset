import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, ReferralProgramSetting } from '@/types/api';

interface ProgramForm {
  isActive: boolean;
  firstTopupBonusPct: string;
  minFirstTopupRupiah: string;
  referrerTopupPct: string;
  referrerMonthlyCapCredits: string;
}

export function ReferralSettingSection() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProgramForm>({
    isActive: false,
    firstTopupBonusPct: '20',
    minFirstTopupRupiah: '10000',
    referrerTopupPct: '10',
    referrerMonthlyCapCredits: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['referral-program-settings'],
    queryFn: async () =>
      (await api.get<ApiResponse<ReferralProgramSetting>>('/referrals/admin/settings')).data.data,
  });

  useEffect(() => {
    if (data) {
      setForm({
        isActive: data.isActive,
        firstTopupBonusPct: String(data.firstTopupBonusPct),
        minFirstTopupRupiah: String(data.minFirstTopupRupiah),
        referrerTopupPct: String(data.referrerTopupPct),
        referrerMonthlyCapCredits:
          data.referrerMonthlyCapCredits != null ? String(data.referrerMonthlyCapCredits) : '',
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await api.put<ApiResponse<ReferralProgramSetting>>('/referrals/admin/settings', {
          isActive: form.isActive,
          firstTopupBonusPct: Number(form.firstTopupBonusPct),
          minFirstTopupRupiah: Number(form.minFirstTopupRupiah),
          referrerTopupPct: Number(form.referrerTopupPct),
          referrerMonthlyCapCredits: form.referrerMonthlyCapCredits.trim()
            ? Number(form.referrerMonthlyCapCredits)
            : null,
        })
      ).data.data,
    onSuccess: async (setting) => {
      await Promise.all([
        queryClient.setQueryData(['referral-program-settings'], setting),
        queryClient.invalidateQueries({ queryKey: ['referral-summary'] }),
      ]);
      setFormError(null);
    },
    onError: (saveError) => setFormError(getApiErrorMessage(saveError, 'Gagal menyimpan program.')),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Program Referral Top Up</CardTitle>
        <CardDescription>
          Atur bonus top up pertama untuk member baru dan bonus berulang untuk pengundang.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted">Memuat pengaturan referral...</p>
        ) : isError ? (
          <p className="text-sm text-destructive">{getApiErrorMessage(error)}</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              Aktifkan Program Referral
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="firstTopupBonusPct">Bonus Top Up Pertama Member Baru (%)</Label>
                <Input
                  id="firstTopupBonusPct"
                  type="number"
                  min={0}
                  max={100}
                  value={form.firstTopupBonusPct}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, firstTopupBonusPct: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="minFirstTopupRupiah">Minimal Top Up Pertama (Rp)</Label>
                <Input
                  id="minFirstTopupRupiah"
                  type="number"
                  min={0}
                  value={form.minFirstTopupRupiah}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, minFirstTopupRupiah: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="referrerTopupPct">Bonus Pengundang per Top Up Berikutnya (%)</Label>
                <Input
                  id="referrerTopupPct"
                  type="number"
                  min={0}
                  max={100}
                  value={form.referrerTopupPct}
                  onChange={(e) => setForm((f) => ({ ...f, referrerTopupPct: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="referrerMonthlyCapCredits">
                  Batas Bulanan Bonus Pengundang (Kredit, opsional)
                </Label>
                <Input
                  id="referrerMonthlyCapCredits"
                  type="number"
                  min={1}
                  placeholder="Kosongkan untuk tanpa batas"
                  value={form.referrerMonthlyCapCredits}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, referrerMonthlyCapCredits: e.target.value }))
                  }
                />
              </div>
            </div>

            {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
