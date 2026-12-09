import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Coins } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SkeletonRows } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, CreditSetting } from '@/types/api';

function formatRupiah(value: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function CreditSettingSection() {
  const queryClient = useQueryClient();
  const [value, setValue] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const settingQuery = useQuery({
    queryKey: ['credit-setting'],
    queryFn: async () => (await api.get<ApiResponse<CreditSetting>>('/settings/credit')).data.data,
  });

  useEffect(() => {
    if (settingQuery.data?.rupiahPerCredit) {
      setValue(String(settingQuery.data.rupiahPerCredit));
    }
  }, [settingQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await api.put<ApiResponse<CreditSetting>>('/settings/credit', {
          rupiahPerCredit: Number(value),
        })
      ).data.data,
    onSuccess: async (setting) => {
      await Promise.all([
        queryClient.setQueryData(['credit-setting'], setting),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
      ]);
      setFormError(null);
    },
    onError: (error) => setFormError(getApiErrorMessage(error, 'Gagal menyimpan nilai credit.')),
  });

  const numericValue = Number(value);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
            <Coins className="h-4 w-4" />
          </span>
          Konversi credit ke Rupiah
        </CardTitle>
        <CardDescription>
          Harga jual produk ditetapkan dalam credit. Nilai ini dipakai untuk menampilkan perkiraan
          harga Rupiah kepada pengguna.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {settingQuery.isLoading ? (
          <SkeletonRows rows={3} />
        ) : settingQuery.isError ? (
          <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
            {getApiErrorMessage(settingQuery.error, 'Gagal memuat pengaturan.')}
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
            <div className="space-y-1.5">
              <Label htmlFor="rupiah-per-credit">Nilai 1 credit (Rupiah)</Label>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-muted-foreground">Rp</span>
                <Input
                  id="rupiah-per-credit"
                  type="number"
                  min="1"
                  step="1"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  placeholder="Contoh: 1000"
                  required
                />
              </div>
            </div>
            {numericValue > 0 && Number.isInteger(numericValue) && (
              <div className="rounded-xl border border-border/70 bg-muted/40 p-4 text-sm">
                <p className="font-medium text-foreground">Contoh harga pengguna</p>
                <p className="mt-1 text-muted-foreground">
                  249 credit = {formatRupiah(249 * numericValue)}
                </p>
                <p className="text-muted-foreground">1 credit = {formatRupiah(numericValue)}</p>
              </div>
            )}
            <div className="flex items-center gap-3">
              <Button
                type="submit"
                disabled={
                  saveMutation.isPending ||
                  !value ||
                  numericValue < 1 ||
                  !Number.isInteger(numericValue)
                }
              >
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan nilai credit'}
              </Button>
              {saveMutation.isSuccess && (
                <span role="status" className="text-sm text-success-text">
                  Nilai credit tersimpan.
                </span>
              )}
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
