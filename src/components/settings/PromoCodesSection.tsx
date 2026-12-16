import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { ListToolbar } from '@/components/ui/list-toolbar';
import { Select } from '@/components/ui/select';
import { SkeletonRows } from '@/components/ui/skeleton';
import { Table, TableWrap, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, PromoCode, PromoProductOption, PromoType } from '@/types/api';
import { useClampPage } from '@/hooks/useClampPage';

interface PromoForm {
  code: string;
  description: string;
  type: PromoType;
  value: string;
  productId: string;
  maxUses: string;
  maxUsesPerUser: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
}

const EMPTY_FORM: PromoForm = {
  code: '',
  description: '',
  type: 'BONUS_CREDITS',
  value: '',
  productId: '',
  maxUses: '',
  maxUsesPerUser: '1',
  startsAt: '',
  expiresAt: '',
  isActive: true,
};

const PROMO_TYPE_LABEL: Record<PromoType, string> = {
  BONUS_CREDITS: 'Bonus kredit (top up)',
  PERCENT: 'Diskon persen (top up)',
  FIRST_TOPUP_BONUS: 'Bonus top up pertama',
  PRODUCT_FREE: 'Unduhan gratis produk',
  PRODUCT_PERCENT: 'Diskon unduhan produk',
};

const DOWNLOAD_PROMO_TYPES: PromoType[] = ['PRODUCT_FREE', 'PRODUCT_PERCENT'];

function isDownloadPromo(type: PromoType) {
  return DOWNLOAD_PROMO_TYPES.includes(type);
}

function formatDateTime(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function toDateTimeLocal(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function describePromo(promo: PromoCode) {
  if (promo.type === 'PERCENT') return `Diskon ${promo.value}% tagihan top up`;
  if (promo.type === 'FIRST_TOPUP_BONUS')
    return `+${promo.value.toLocaleString('id-ID')} kredit top up pertama`;
  if (promo.type === 'PRODUCT_FREE') return 'Unduhan gratis';
  if (promo.type === 'PRODUCT_PERCENT') return `Diskon ${promo.value}% unduhan`;
  return `+${promo.value.toLocaleString('id-ID')} kredit`;
}

export function PromoCodesSection() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromoCode | null>(null);
  const [form, setForm] = useState<PromoForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'code'>('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const promosQuery = useQuery({
    queryKey: ['admin-promos'],
    queryFn: async () => (await api.get<ApiResponse<PromoCode[]>>('/promos/admin')).data.data,
  });

  const productsQuery = useQuery({
    queryKey: ['admin-promo-products'],
    queryFn: async () =>
      (await api.get<ApiResponse<PromoProductOption[]>>('/promos/admin/products')).data.data,
  });

  const productById = useMemo(
    () => new Map((productsQuery.data ?? []).map((product) => [product.id, product])),
    [productsQuery.data],
  );

  const saveMutation = useMutation({
    mutationFn: async (data: PromoForm) => {
      const downloadPromo = isDownloadPromo(data.type);
      const body = {
        code: data.code.trim(),
        description: data.description.trim() || null,
        type: data.type,
        value: data.type === 'PRODUCT_FREE' ? 100 : Number(data.value),
        productId: downloadPromo ? data.productId : null,
        maxUses: data.maxUses.trim() ? Number(data.maxUses) : null,
        maxUsesPerUser: Number(data.maxUsesPerUser) || 1,
        startsAt: data.startsAt ? new Date(data.startsAt).toISOString() : null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
        isActive: data.isActive,
      };
      if (editingPromo) {
        return (await api.patch<ApiResponse<PromoCode>>(`/promos/admin/${editingPromo.id}`, body))
          .data.data;
      }
      return (await api.post<ApiResponse<PromoCode>>('/promos/admin', body)).data.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-promos'] });
      setModalOpen(false);
      setEditingPromo(null);
      setForm(EMPTY_FORM);
      setFormError(null);
    },
    onError: (error) => setFormError(getApiErrorMessage(error, 'Gagal menyimpan kode promo.')),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/promos/admin/${id}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['admin-promos'] }),
  });

  const promos = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('id-ID');
    return (promosQuery.data ?? [])
      .filter((promo) => statusFilter === 'all' || promo.isActive === (statusFilter === 'active'))
      .filter(
        (promo) =>
          !normalizedSearch ||
          promo.code.toLocaleLowerCase('id-ID').includes(normalizedSearch) ||
          promo.description?.toLocaleLowerCase('id-ID').includes(normalizedSearch),
      )
      .sort((a, b) => {
        if (sort === 'code') return a.code.localeCompare(b.code, 'id-ID');
        const dateOrder = a.createdAt.localeCompare(b.createdAt);
        return sort === 'newest' ? -dateOrder : dateOrder;
      });
  }, [promosQuery.data, search, sort, statusFilter]);
  const totalPages = Math.max(1, Math.ceil(promos.length / pageSize));
  useClampPage(page, setPage, totalPages);
  const pagePromos = promos.slice((page - 1) * pageSize, page * pageSize);

  const openNewPromo = () => {
    setEditingPromo(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditPromo = (promo: PromoCode) => {
    setEditingPromo(promo);
    setForm({
      code: promo.code,
      description: promo.description ?? '',
      type: promo.type,
      value: String(promo.value),
      productId: promo.productId ?? '',
      maxUses: promo.maxUses === null ? '' : String(promo.maxUses),
      maxUsesPerUser: String(promo.maxUsesPerUser),
      startsAt: toDateTimeLocal(promo.startsAt),
      expiresAt: toDateTimeLocal(promo.expiresAt),
      isActive: promo.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const downloadPromo = isDownloadPromo(form.type);
  const promoProduct = form.productId ? productById.get(form.productId) : undefined;

  return (
    <>
      <Card>
        <CardHeader className="gap-3">
          <div>
            <CardTitle>Daftar kode promo</CardTitle>
            <CardDescription className="mt-1.5">
              Promo persen memotong nominal tagihan QRIS; promo kredit menambah saldo setelah
              pembayaran terverifikasi, dan bonus top up pertama hanya berlaku sebelum pengguna
              punya top up lunas. Promo produk diklaim sekali dengan kodenya di halaman Unduh, lalu
              otomatis berlaku saat pengguna mengunduh produk terkait.
            </CardDescription>
          </div>
          <Button size="sm" className="w-fit" onClick={openNewPromo}>
            <Plus className="h-4 w-4" /> Tambah kode promo
          </Button>
        </CardHeader>
        <CardContent>
          <ListToolbar className="mb-4">
            <Input
              className="sm:col-span-2 lg:col-span-6"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Cari kode atau deskripsi promo"
              aria-label="Cari kode promo"
            />
            <Select
              wrapperClassName="min-w-0 sm:col-span-1 lg:col-span-3"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as typeof statusFilter);
                setPage(1);
              }}
              aria-label="Filter status promo"
            >
              <option value="all">Semua status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </Select>
            <Select
              wrapperClassName="min-w-0 sm:col-span-1 lg:col-span-3"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as typeof sort);
                setPage(1);
              }}
              aria-label="Urutkan kode promo"
            >
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
              <option value="code">Kode A–Z</option>
            </Select>
          </ListToolbar>
          {promosQuery.isLoading ? (
            <SkeletonRows rows={5} />
          ) : promosQuery.isError ? (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {getApiErrorMessage(promosQuery.error, 'Gagal memuat kode promo.')}
            </div>
          ) : pagePromos.length ? (
            <TableWrap>
              <Table>
                <THead>
                  <TR>
                    <TH>Kode</TH>
                    <TH>Manfaat</TH>
                    <TH>Kuota</TH>
                    <TH>Berlaku</TH>
                    <TH>Status</TH>
                    <TH className="text-right">Aksi</TH>
                  </TR>
                </THead>
                <TBody>
                  {pagePromos.map((promo) => {
                    const used = promo._count?.redemptions ?? 0;
                    const exhausted = promo.maxUses !== null && used >= promo.maxUses;
                    const now = new Date();
                    const expired = promo.expiresAt ? new Date(promo.expiresAt) <= now : false;
                    const notStarted = promo.startsAt ? new Date(promo.startsAt) > now : false;
                    return (
                      <TR key={promo.id}>
                        <TD>
                          <p className="font-mono font-bold text-foreground">{promo.code}</p>
                          {promo.description && (
                            <p className="max-w-[220px] truncate text-xs text-muted-foreground">
                              {promo.description}
                            </p>
                          )}
                        </TD>
                        <TD>
                          <p className="font-medium">{describePromo(promo)}</p>
                          {promo.product && (
                            <p className="max-w-[220px] truncate text-xs text-muted-foreground">
                              Produk: {promo.product.name}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {isDownloadPromo(promo.type)
                              ? 'Diklaim sekali di halaman Unduh, lalu otomatis berlaku'
                              : 'Dipakai dengan memasukkan kode saat top up'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            maks {promo.maxUsesPerUser}x per akun
                          </p>
                        </TD>
                        <TD>
                          <p className="tabular-nums">
                            {used.toLocaleString('id-ID')}
                            {promo.maxUses === null
                              ? ' / ∞'
                              : ` / ${promo.maxUses.toLocaleString('id-ID')}`}
                          </p>
                          {promo.pendingUses ? (
                            <p className="text-xs text-muted-foreground">
                              +{promo.pendingUses.toLocaleString('id-ID')} menunggu bayar
                            </p>
                          ) : null}
                          {exhausted && (
                            <Badge variant="error" className="mt-1">
                              Habis
                            </Badge>
                          )}
                        </TD>
                        <TD className="text-xs text-muted-foreground">
                          <p>{formatDateTime(promo.startsAt)}</p>
                          <p>s/d {formatDateTime(promo.expiresAt)}</p>
                        </TD>
                        <TD>
                          {notStarted ? (
                            <Badge variant="warning">Terjadwal</Badge>
                          ) : expired ? (
                            <Badge variant="outline">Kedaluwarsa</Badge>
                          ) : promo.isActive ? (
                            <Badge variant="success">Aktif</Badge>
                          ) : (
                            <Badge variant="outline">Nonaktif</Badge>
                          )}
                        </TD>
                        <TD>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Ubah ${promo.code}`}
                              onClick={() => openEditPromo(promo)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Hapus ${promo.code}`}
                              disabled={deleteMutation.isPending}
                              onClick={() => {
                                if (window.confirm(`Hapus kode promo ${promo.code}?`))
                                  deleteMutation.mutate(promo.id);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-error-text" />
                            </Button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </TableWrap>
          ) : (
            <EmptyState
              icon={<TicketPercent className="h-5 w-5" />}
              title={promos.length ? 'Tidak ada promo di halaman ini' : 'Promo tidak ditemukan'}
              description={
                promos.length
                  ? 'Coba kembali ke halaman sebelumnya.'
                  : 'Ubah kata kunci atau filter status, atau buat kode promo baru.'
              }
              action={
                promos.length ? undefined : (
                  <Button size="sm" onClick={openNewPromo}>
                    <Plus className="h-4 w-4" /> Tambah kode promo
                  </Button>
                )
              }
            />
          )}
          {!promosQuery.isLoading && !promosQuery.isError && promos.length > 0 && (
            <Pagination
              meta={{ page, limit: pageSize, total: promos.length, totalPages }}
              itemLabel="kode promo"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
          {deleteMutation.isError && (
            <p className="mt-3 text-sm text-error-text">
              {getApiErrorMessage(deleteMutation.error, 'Gagal menghapus kode promo.')}
            </p>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingPromo ? `Ubah ${editingPromo.code}` : 'Tambah kode promo'}
        description="Promo top up dipakai lewat kode saat isi saldo. Promo produk otomatis diterapkan saat pengguna mengunduh produk terkait."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setFormError(null);
            saveMutation.mutate(form);
          }}
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {formError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="promo-code">Kode promo</Label>
              <Input
                id="promo-code"
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                maxLength={40}
                placeholder="Contoh: HEMAT15"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="promo-type">Jenis promo</Label>
              <Select
                id="promo-type"
                value={form.type}
                onChange={(event) =>
                  setForm({ ...form, type: event.target.value as PromoType, value: '' })
                }
              >
                <option value="BONUS_CREDITS">{PROMO_TYPE_LABEL.BONUS_CREDITS}</option>
                <option value="PERCENT">{PROMO_TYPE_LABEL.PERCENT}</option>
                <option value="FIRST_TOPUP_BONUS">{PROMO_TYPE_LABEL.FIRST_TOPUP_BONUS}</option>
                <option value="PRODUCT_FREE">{PROMO_TYPE_LABEL.PRODUCT_FREE}</option>
                <option value="PRODUCT_PERCENT">{PROMO_TYPE_LABEL.PRODUCT_PERCENT}</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="promo-description">Deskripsi (opsional)</Label>
            <Input
              id="promo-description"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              maxLength={200}
              placeholder="Contoh: Campaign Ramadan 2026"
            />
          </div>
          {downloadPromo && (
            <div className="space-y-1.5">
              <Label htmlFor="promo-product">Produk</Label>
              <Select
                id="promo-product"
                value={form.productId}
                onChange={(event) => setForm({ ...form, productId: event.target.value })}
                required
              >
                <option value="">Pilih produk</option>
                {(productsQuery.data ?? []).map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                    {product.isActive ? '' : ' (nonaktif)'} · {product.priceCredits} kredit
                  </option>
                ))}
              </Select>
              {productsQuery.isLoading && (
                <p className="text-xs text-muted-foreground">Memuat produk...</p>
              )}
              {productsQuery.isError && (
                <p className="text-xs text-error-text">
                  {getApiErrorMessage(productsQuery.error, 'Gagal memuat produk.')}
                </p>
              )}
              {promoProduct && form.type === 'PRODUCT_FREE' && (
                <p className="text-xs text-muted-foreground">
                  Pengguna bisa mengunduh {promoProduct.name} senilai{' '}
                  {promoProduct.priceCredits.toLocaleString('id-ID')} kredit secara gratis sesuai
                  kuota.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Bagikan kode ini ke pengguna. Setelah diklaim sekali di halaman Unduh, promo
                otomatis berlaku untuk produk tersebut.
              </p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            {form.type !== 'PRODUCT_FREE' ? (
              <div className="space-y-1.5">
                <Label htmlFor="promo-value">
                  {form.type === 'PERCENT' || form.type === 'PRODUCT_PERCENT'
                    ? 'Diskon (%)'
                    : 'Bonus (kredit)'}
                </Label>
                <Input
                  id="promo-value"
                  type="number"
                  min="1"
                  max={
                    form.type === 'PERCENT' || form.type === 'PRODUCT_PERCENT' ? '100' : '1000000'
                  }
                  step="1"
                  value={form.value}
                  onChange={(event) => setForm({ ...form, value: event.target.value })}
                  required
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Potongan</Label>
                <div className="flex h-10 items-center rounded-lg border border-border bg-muted px-3 text-sm text-muted-foreground">
                  100% (gratis)
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="promo-max-uses">Maks. pemakaian</Label>
              <Input
                id="promo-max-uses"
                type="number"
                min="1"
                step="1"
                value={form.maxUses}
                onChange={(event) => setForm({ ...form, maxUses: event.target.value })}
                placeholder="Tanpa batas"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="promo-max-per-user">Per akun</Label>
              <Input
                id="promo-max-per-user"
                type="number"
                min="1"
                max="100"
                step="1"
                value={form.maxUsesPerUser}
                onChange={(event) => setForm({ ...form, maxUsesPerUser: event.target.value })}
                required
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="promo-starts-at">Berlaku mulai</Label>
              <Input
                id="promo-starts-at"
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) => setForm({ ...form, startsAt: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="promo-expires-at">Berakhir pada</Label>
              <Input
                id="promo-expires-at"
                type="datetime-local"
                value={form.expiresAt}
                onChange={(event) => setForm({ ...form, expiresAt: event.target.value })}
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
            />
            Kode promo aktif
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan kode promo'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
