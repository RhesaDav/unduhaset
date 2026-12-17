import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CreditCard, Layers, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Table, TableWrap, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, PublicProduct, PublicProductList } from '@/types/api';

interface AdminBundle {
  id: string;
  name: string;
  description: string | null;
  priceCredits: number;
  priceRupiah: number;
  validDays: number | null;
  isActive: boolean;
  paidPurchaseCount: number;
  items: {
    id: string;
    productId: string;
    quota: number;
    product: { id: string; name: string; providerId: string; priceCredits: number };
  }[];
}

const DEFAULT_QUOTA = '5';

export function BundleManagementSection() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceCredits, setPriceCredits] = useState('250');
  const [validDays, setValidDays] = useState('');
  const [isActive, setIsActive] = useState(true);
  // productId -> kuota (string). Produk ada di map = tercentang masuk paket.
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: bundles = [], isLoading } = useQuery({
    queryKey: ['admin-bundles'],
    queryFn: async () => (await api.get<{ bundles: AdminBundle[] }>('/bundles/admin')).data.bundles,
  });

  // Katalog lengkap (semua produk aktif), bukan halaman paginasi tabel produk.
  const { data: catalogData, isLoading: catalogLoading } = useQuery({
    queryKey: ['bundle-product-catalog'],
    queryFn: async () =>
      (await api.get<ApiResponse<PublicProductList>>('/products/public')).data.data,
  });
  const catalog: PublicProduct[] = useMemo(() => catalogData?.products ?? [], [catalogData]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((p) => {
      if (showSelectedOnly && !selected[p.id]) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.providerId.toLowerCase().includes(q) ||
        (p.category?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [catalog, searchQuery, showSelectedOnly, selected]);

  const selectedItems = useMemo(
    () =>
      Object.entries(selected)
        .map(([productId, quota]) => ({
          product: catalog.find((p) => p.id === productId),
          quota: Number(quota),
        }))
        .filter((i) => i.product),
    [selected, catalog],
  );

  const totalQuota = selectedItems.reduce((sum, i) => sum + (i.quota || 0), 0);
  const satuanValue = selectedItems.reduce(
    (sum, i) => sum + (i.product?.priceCredits ?? 0) * (i.quota || 0),
    0,
  );
  const bundlePrice = Number(priceCredits) || 0;
  const savings = satuanValue - bundlePrice;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setPriceCredits('250');
    setValidDays('');
    setIsActive(true);
    setSelected({});
    setSearchQuery('');
    setShowSelectedOnly(false);
    setErrorMsg(null);
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (bundle: AdminBundle) => {
    setEditingId(bundle.id);
    setName(bundle.name);
    setDescription(bundle.description ?? '');
    setPriceCredits(String(bundle.priceCredits));
    setValidDays(bundle.validDays ? String(bundle.validDays) : '');
    setIsActive(bundle.isActive);
    setSelected(Object.fromEntries(bundle.items.map((i) => [i.productId, String(i.quota)])));
    setSearchQuery('');
    setShowSelectedOnly(false);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const toggleProduct = (product: PublicProduct, checked: boolean) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (checked) {
        next[product.id] = prev[product.id] ?? DEFAULT_QUOTA;
      } else {
        delete next[product.id];
      }
      return next;
    });
  };

  const saveMutation = useMutation({
    mutationFn: async (items: { productId: string; quota: number }[]) => {
      const body = {
        name,
        description: description.trim() || null,
        priceCredits: Number(priceCredits),
        validDays: validDays.trim() ? Number(validDays) : null,
        isActive,
        items,
      };
      if (editingId) {
        return (await api.put(`/bundles/admin/${editingId}`, body)).data;
      }
      return (await api.post('/bundles/admin', body)).data;
    },
    onSuccess: async () => {
      resetForm();
      setFormOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-bundles'] }),
        queryClient.invalidateQueries({ queryKey: ['public-bundles'] }),
      ]);
    },
    onError: (err) =>
      setErrorMsg(getApiErrorMessage(err, editingId ? 'Gagal menyimpan paket.' : 'Gagal membuat paket.')),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/bundles/admin/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-bundles'] }),
        queryClient.invalidateQueries({ queryKey: ['public-bundles'] }),
      ]);
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const entries = Object.entries(selected);
    if (entries.length === 0) {
      setErrorMsg('Centang minimal satu produk untuk masuk ke paket.');
      return;
    }
    const items = entries.map(([productId, quota]) => ({ productId, quota: Number(quota) }));
    if (items.some((i) => !Number.isInteger(i.quota) || i.quota < 1)) {
      setErrorMsg('Kuota setiap produk terpilih harus bilangan bulat minimal 1.');
      return;
    }
    setErrorMsg(null);
    saveMutation.mutate(items);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Paket Bundling Produk</CardTitle>
              <CardDescription>
                Buat paket bundling berisi beberapa produk dengan harga kredit dan kuota unduhan khusus.
              </CardDescription>
            </div>
          </div>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Buat Paket Baru
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <TableWrap>
          <Table>
            <THead>
              <TR>
                <TH>Nama Paket</TH>
                <TH>Harga</TH>
                <TH>Masa Berlaku</TH>
                <TH>Isi Paket</TH>
                <TH>Status</TH>
                <TH>Terjual</TH>
                <TH className="text-right">Aksi</TH>
              </TR>
            </THead>
            <TBody>
              {isLoading ? (
                <TR>
                  <TD colSpan={7} className="py-8 text-center text-muted-foreground">
                    Memuat daftar paket...
                  </TD>
                </TR>
              ) : bundles.length === 0 ? (
                <TR>
                  <TD colSpan={7}>
                    <div className="flex flex-col items-center justify-center py-12">
                      <Package className="mb-3 h-12 w-12 text-muted-foreground/30" />
                      <p className="text-sm text-muted-foreground">Belum ada paket bundling.</p>
                      <Button variant="outline" size="sm" className="mt-3" onClick={openCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Buat Paket Pertama
                      </Button>
                    </div>
                  </TD>
                </TR>
              ) : (
                bundles.map((b) => (
                  <TR key={b.id}>
                    <TD>
                      <div className="font-semibold">{b.name}</div>
                      {b.description && (
                        <div className="mt-0.5 text-xs text-muted-foreground">{b.description}</div>
                      )}
                    </TD>
                    <TD>
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-medium tabular-nums">
                          {b.priceCredits.toLocaleString('id-ID')} kredit
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        Rp{b.priceRupiah.toLocaleString('id-ID')}
                      </div>
                    </TD>
                    <TD>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        {b.validDays ? `${b.validDays} hari` : 'Selamanya'}
                      </div>
                    </TD>
                    <TD>
                      <div className="flex max-w-64 flex-wrap gap-1">
                        {b.items.map((item) => (
                          <Badge key={item.id} variant="secondary">
                            {item.product.name} ×{item.quota}
                          </Badge>
                        ))}
                      </div>
                    </TD>
                    <TD>
                      <Badge variant={b.isActive ? 'success' : 'outline'}>
                        {b.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </TD>
                    <TD>
                      <span className="tabular-nums">{b.paidPurchaseCount}</span>
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Ubah ${b.name}`}
                          onClick={() => openEdit(b)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          aria-label={`Hapus ${b.name}`}
                          disabled={deleteMutation.isPending}
                          onClick={() => {
                            if (window.confirm(`Hapus paket ${b.name}? Paket yang sudah pernah dibeli akan dinonaktifkan.`)) {
                              deleteMutation.mutate(b.id);
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))
              )}
            </TBody>
          </Table>
        </TableWrap>
      </CardContent>

      <Modal
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) resetForm();
        }}
        title={editingId ? 'Ubah Paket Bundling' : 'Buat Paket Bundling Baru'}
        description="Centang produk dari katalog, lalu tentukan kuota unduhan untuk tiap produk terpilih."
        className="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bundle-name" className="flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5 text-muted-foreground" />
                Nama Paket
              </Label>
              <Input
                id="bundle-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: Paket Kreator"
                required
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bundle-price" className="flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                Harga Paket (Kredit)
              </Label>
              <Input
                id="bundle-price"
                type="number"
                min={1}
                value={priceCredits}
                onChange={(e) => setPriceCredits(e.target.value)}
                required
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bundle-validity" className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                Masa Berlaku (Hari, opsional)
              </Label>
              <Input
                id="bundle-validity"
                type="number"
                min={1}
                value={validDays}
                onChange={(e) => setValidDays(e.target.value)}
                placeholder="Kosongkan = selamanya"
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bundle-description">Deskripsi (opsional)</Label>
              <Input
                id="bundle-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Keterangan singkat"
                className="h-10"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                Isi Paket &amp; Kuota
              </Label>
              <Badge variant="secondary">
                {selectedItems.length} produk terpilih · {totalQuota} kuota
              </Badge>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari nama produk, provider ID, atau kategori..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 pl-9"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={showSelectedOnly}
                  onChange={(e) => setShowSelectedOnly(e.target.checked)}
                />
                Hanya terpilih
              </label>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl">
              <TableWrap>
                <Table>
                  <THead>
                    <TR>
                      <TH className="w-10">Pilih</TH>
                      <TH>Produk</TH>
                      <TH>Kategori</TH>
                      <TH className="text-right">Harga Satuan</TH>
                      <TH className="w-32 text-right">Kuota</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {catalogLoading ? (
                      <TR>
                        <TD colSpan={5} className="py-6 text-center text-muted-foreground">
                          Memuat katalog produk...
                        </TD>
                      </TR>
                    ) : filteredProducts.length === 0 ? (
                      <TR>
                        <TD colSpan={5} className="py-6 text-center text-muted-foreground">
                          {showSelectedOnly
                            ? 'Belum ada produk terpilih yang cocok.'
                            : 'Tidak ada produk yang cocok dengan pencarian.'}
                        </TD>
                      </TR>
                    ) : (
                      filteredProducts.map((product) => {
                        const isSelected = Boolean(selected[product.id]);
                        return (
                          <TR key={product.id} className={isSelected ? 'bg-accent/60' : undefined}>
                            <TD>
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                checked={isSelected}
                                aria-label={`Pilih ${product.name}`}
                                onChange={(e) => toggleProduct(product, e.target.checked)}
                              />
                            </TD>
                            <TD>
                              <p className="font-medium">{product.name}</p>
                              <p className="truncate font-mono text-xs text-muted-foreground">
                                {product.providerId}
                              </p>
                            </TD>
                            <TD>
                              {product.category ? (
                                <Badge variant="secondary">{product.category.name}</Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TD>
                            <TD className="text-right tabular-nums">
                              {product.priceCredits.toLocaleString('id-ID')} kredit
                            </TD>
                            <TD>
                              <div className="flex items-center justify-end gap-1">
                                <Input
                                  type="number"
                                  min={1}
                                  step={1}
                                  className="h-9 w-20 text-right tabular-nums"
                                  value={selected[product.id] ?? ''}
                                  placeholder={DEFAULT_QUOTA}
                                  disabled={!isSelected}
                                  aria-label={`Kuota ${product.name}`}
                                  onChange={(e) =>
                                    setSelected((prev) => ({ ...prev, [product.id]: e.target.value }))
                                  }
                                />
                                <span className="text-xs text-muted-foreground">x</span>
                              </div>
                            </TD>
                          </TR>
                        );
                      })
                    )}
                  </TBody>
                </Table>
              </TableWrap>
            </div>

            {selectedItems.length > 0 && (
              <div className="grid gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Nilai satuan terpilih</p>
                  <p className="font-semibold tabular-nums">
                    {satuanValue.toLocaleString('id-ID')} kredit
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Harga paket</p>
                  <p className="font-semibold tabular-nums">
                    {bundlePrice.toLocaleString('id-ID')} kredit
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Selisih untuk member</p>
                  <p
                    className={
                      savings < 0
                        ? 'font-semibold tabular-nums text-error-text'
                        : 'font-semibold tabular-nums text-success-text'
                    }
                  >
                    {savings < 0
                      ? `Lebih mahal ${Math.abs(savings).toLocaleString('id-ID')} kredit`
                      : `Hemat ${savings.toLocaleString('id-ID')} kredit`}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border/50 bg-background p-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <span>Aktifkan paket setelah disimpan</span>
            </label>
            <Badge variant={isActive ? 'success' : 'outline'}>
              {isActive ? 'Akan Aktif' : 'Akan Nonaktif'}
            </Badge>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-error/20 bg-error-soft p-3 text-sm text-error-text">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Menyimpan...' : editingId ? 'Simpan Paket' : 'Buat Paket'}
            </Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
