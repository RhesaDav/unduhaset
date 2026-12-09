import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Coins, Gift, Handshake, UserPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, ReferralProgramSetting } from '@/types/api';

interface ProgramForm {
  isActive: boolean;
  newMemberBonusCredits: string;
  memberReferrerBonusCredits: string;
  minimumTopupRupiah: string;
  merchantCommissionPct: string;
  merchantAttributionDays: string;
}

export function ReferralSettingSection() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProgramForm>({
    isActive: false,
    newMemberBonusCredits: '5',
    memberReferrerBonusCredits: '5',
    minimumTopupRupiah: '10000',
    merchantCommissionPct: '10',
    merchantAttributionDays: '90',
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
        newMemberBonusCredits: String(data.newMemberBonusCredits),
        memberReferrerBonusCredits: String(data.memberReferrerBonusCredits),
        minimumTopupRupiah: String(data.minimumTopupRupiah),
        merchantCommissionPct: String(data.merchantCommissionPct),
        merchantAttributionDays: String(data.merchantAttributionDays),
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await api.put<ApiResponse<ReferralProgramSetting>>('/referrals/admin/settings', {
          isActive: form.isActive,
          newMemberBonusCredits: Number(form.newMemberBonusCredits),
          memberReferrerBonusCredits: Number(form.memberReferrerBonusCredits),
          minimumTopupRupiah: Number(form.minimumTopupRupiah),
          merchantCommissionPct: Number(form.merchantCommissionPct),
          merchantAttributionDays: Number(form.merchantAttributionDays),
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
        <CardTitle>Program referral & merchant</CardTitle>
        <CardDescription>
          Atur insentif akuisisi member dan komisi merchant. Perubahan berlaku untuk transaksi baru.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <section
          aria-labelledby="referral-admin-guide-title"
          className="mb-6 rounded-xl border border-primary/15 bg-primary-soft/30 p-4 sm:p-5"
        >
          <div className="mb-4">
            <h3 id="referral-admin-guide-title" className="font-semibold text-foreground">
              Cara kerja member, referral, dan merchant
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Program ini mengubah referral menjadi pengguna aktif, lalu memberi insentif sesuai
              peran orang yang mengundang.
            </p>
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-lg border border-border/80 bg-card p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Users className="h-4 w-4 text-primary" /> Member
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Pendaftar baru otomatis menjadi member. Jika mendaftar dengan kode member lain,
                member baru mendapat bonus point setelah memenuhi minimum top up dan menyelesaikan
                unduhan pertamanya. Pengundang member aktif juga mendapat bonus.
              </p>
            </div>
            <div className="rounded-lg border border-border/80 bg-card p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Handshake className="h-4 w-4 text-primary" /> Merchant / partner
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Ubah role pengguna menjadi{' '}
                <strong className="text-foreground">Partner / Merchant</strong> di halaman Pengguna.
                Member yang mendaftar lewat kode merchant menghasilkan komisi dari unduhan sukses
                selama masa atribusi yang diatur di bawah.
              </p>
            </div>
            <div className="rounded-lg border border-border/80 bg-card p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <BadgeCheck className="h-4 w-4 text-primary" /> Syarat & pencairan point
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Syarat minimum top up berlaku untuk bonus referral dan komisi merchant. Komisi
                dihitung dari harga jual unduhan sukses, lalu masuk ke dompet sebagai point saat
                akumulasinya mencapai nilai 1 point.
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-border/70 bg-card/70 p-3 text-xs leading-relaxed text-muted-foreground">
            <Coins className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p>
              Perlu diketahui: kode referral mengunci jenis pengundang saat pendaftaran. Jika role
              member diubah menjadi merchant setelah orang yang diajak mendaftar, referral lama
              tetap mengikuti aturan bonus member; komisi merchant berlaku untuk pendaftaran baru
              melalui kode merchant.
            </p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Bonus dan komisi hanya diproses ketika program diaktifkan. Pengaturan baru tidak
            mengubah transaksi yang sudah tercatat.
          </p>
        </section>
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
              <span className="font-medium text-foreground">
                Aktifkan referral dan komisi partner
              </span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="new-member-bonus">
                  <Gift className="mr-1 inline h-4 w-4" /> Bonus member baru (point)
                </Label>
                <Input
                  id="new-member-bonus"
                  type="number"
                  min="0"
                  step="1"
                  value={form.newMemberBonusCredits}
                  onChange={(event) =>
                    setForm({ ...form, newMemberBonusCredits: event.target.value })
                  }
                  required
                />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Diberikan satu kali setelah member berhasil top up minimal sesuai syarat dan
                  menyelesaikan unduhan pertama.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="member-referrer-bonus">
                  <UserPlus className="mr-1 inline h-4 w-4" /> Bonus pengundang member (point)
                </Label>
                <Input
                  id="member-referrer-bonus"
                  type="number"
                  min="0"
                  max="1000000"
                  step="1"
                  value={form.memberReferrerBonusCredits}
                  onChange={(event) =>
                    setForm({ ...form, memberReferrerBonusCredits: event.target.value })
                  }
                  required
                />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Hanya untuk referral member ke member. Merchant mendapat komisi persentase, tanpa
                  bonus tetap tambahan.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="minimum-topup">Minimum total top up berhasil (Rp)</Label>
                <Input
                  id="minimum-topup"
                  type="number"
                  min="0"
                  max="10000000"
                  step="1000"
                  value={form.minimumTopupRupiah}
                  onChange={(event) => setForm({ ...form, minimumTopupRupiah: event.target.value })}
                  required
                />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Akumulasi top up berstatus lunas. Isi 0 untuk menghapus syarat minimum.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="merchant-commission">
                  <Handshake className="mr-1 inline h-4 w-4" /> Komisi merchant (%)
                </Label>
                <Input
                  id="merchant-commission"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={form.merchantCommissionPct}
                  onChange={(event) =>
                    setForm({ ...form, merchantCommissionPct: event.target.value })
                  }
                  required
                />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Persentase dari nilai unduhan sukses. Komisi rupiah diakumulasikan dan ditukar ke
                  point setiap mencapai nilai 1 point.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="merchant-attribution">Masa komisi merchant (hari)</Label>
                <Input
                  id="merchant-attribution"
                  type="number"
                  min="0"
                  max="3650"
                  step="1"
                  value={form.merchantAttributionDays}
                  onChange={(event) =>
                    setForm({ ...form, merchantAttributionDays: event.target.value })
                  }
                  required
                />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Dihitung sejak member mendaftar. Isi 0 untuk komisi tanpa batas waktu.
                </p>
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
