import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Check, FolderTree, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { BundleManagementSection } from '@/components/bundles/BundleManagementSection';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { ListToolbar } from '@/components/ui/list-toolbar';
import { Select } from '@/components/ui/select';
import { SkeletonRows } from '@/components/ui/skeleton';
import { Table, TableWrap, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { api, getApiErrorMessage } from '@/lib/api';
import { useClampPage } from '@/hooks/useClampPage';
import type {
  ApiResponse,
  CategoryItem,
  CreditSetting,
  PaginationMeta,
  Product,
} from '@/types/api';

interface ProductForm {
  name: string;
  providerId: string;
  categoryId: string;
  priceCredits: string;
  isActive: boolean;
}

const EMPTY_FORM: ProductForm = {
  name: '',
  providerId: '',
  categoryId: '',
  priceCredits: '1',
  isActive: true,
};

const PAGE_SIZE = 20;

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ProductManagementPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'priceCredits' | 'createdAt'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [modalOpen, setModalOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ['products', page, pageSize, search, categoryFilter, statusFilter, sortBy, sortDir],
    queryFn: async () =>
      (
        await api.get<ApiResponse<Product[]>>('/products', {
          params: {
            page,
            limit: pageSize,
            search,
            categoryId: categoryFilter || undefined,
            status: statusFilter,
            sortBy,
            sortDir,
          },
        })
      ).data,
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: async () =>
      (await api.get<ApiResponse<CategoryItem[]>>('/products/categories')).data.data,
  });
  const creditSettingQuery = useQuery({
    queryKey: ['credit-setting'],
    queryFn: async () => (await api.get<ApiResponse<CreditSetting>>('/settings/credit')).data.data,
  });

  const products = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta as PaginationMeta | undefined;
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const rupiahPerCredit = creditSettingQuery.data?.rupiahPerCredit ?? null;
  useClampPage(page, setPage, meta?.totalPages);

  const invalidateProducts = async () => {
    await queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (data: ProductForm) => {
      const body = {
        name: data.name.trim(),
        providerId: data.providerId.trim(),
        categoryId: data.categoryId || null,
        priceCredits: Number(data.priceCredits),
        isActive: data.isActive,
      };
      if (editingProduct) {
        return (await api.patch<ApiResponse<Product>>(`/products/${editingProduct.id}`, body)).data
          .data;
      }
      return (await api.post<ApiResponse<Product>>('/products', body)).data.data;
    },
    onSuccess: async () => {
      await invalidateProducts();
      setModalOpen(false);
      setEditingProduct(null);
      setForm(EMPTY_FORM);
      setFormError(null);
    },
    onError: (error) => setFormError(getApiErrorMessage(error, 'Gagal menyimpan produk.')),
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/products/${id}`),
    onSuccess: invalidateProducts,
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (name: string) => api.post('/products/categories', { name: name.trim() }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      setNewCategoryName('');
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) =>
      api.patch(`/products/categories/${id}`, { name: name.trim() }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        invalidateProducts(),
      ]);
      setEditingCategoryId(null);
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/products/categories/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        invalidateProducts(),
      ]);
    },
    onError: (error) => window.alert(getApiErrorMessage(error, 'Gagal menghapus kategori.')),
  });

  const categoryOptions = useMemo(
    () => categories.filter((c) => c.name !== 'Source default'),
    [categories],
  );

  const openNewProduct = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      providerId: product.providerId,
      categoryId: product.category?.id ?? '',
      priceCredits: String(product.priceCredits),
      isActive: product.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const applySearch = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Kelola produk"
        description="Atur nama produk, provider ID, kategori, dan harga jual dalam credit."
        actions={
          <>
            <Button variant="outline" onClick={() => setCategoriesOpen(true)}>
              <FolderTree className="h-4 w-4" /> Kategori
            </Button>
            <Button variant="outline" asChild>
              <Link to="/settings/credits">Atur nilai Rupiah / credit</Link>
            </Button>
            <Button onClick={openNewProduct}>
              <Plus className="h-4 w-4" /> Tambah produk
            </Button>
          </>
        }
      />

      <BundleManagementSection />

      <div className="flex flex-col gap-3 rounded-xl border border-primary/15 bg-primary-soft/40 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">Nilai credit saat ini</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Produk memiliki harga tetap dalam credit. Nilai Rupiah dipakai untuk menampilkan
            estimasi harga ke pengguna.
          </p>
        </div>
        {rupiahPerCredit ? (
          <Badge className="w-fit" variant="solid">
            1 credit = {formatRupiah(rupiahPerCredit)}
          </Badge>
        ) : (
          <Badge variant="outline" className="w-fit">
            Belum diatur
          </Badge>
        )}
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div>
            <CardTitle>Katalog produk</CardTitle>
            <CardDescription className="mt-1.5">
              Provider ID harus sama persis dengan ID produk yang dikembalikan API download. Produk
              yang diarsipkan tidak dapat dipesan.
            </CardDescription>
          </div>
          <ListToolbar className="w-full">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                applySearch();
              }}
              className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-4"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Cari nama, provider ID, atau kategori..."
                />
              </div>
              <Button type="submit" variant="outline" aria-label="Cari">
                Cari
              </Button>
            </form>
            <div className="grid min-w-0 grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-8">
              <Select
                className="w-full"
                wrapperClassName="min-w-0 sm:col-span-1 lg:col-span-3"
                value={categoryFilter}
                onChange={(event) => {
                  setPage(1);
                  setCategoryFilter(event.target.value);
                }}
                aria-label="Filter kategori"
              >
                <option value="">Semua kategori</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
              <Select
                className="w-full"
                wrapperClassName="min-w-0 sm:col-span-1 lg:col-span-2"
                value={statusFilter}
                onChange={(event) => {
                  setPage(1);
                  setStatusFilter(event.target.value as typeof statusFilter);
                }}
                aria-label="Filter status"
              >
                <option value="all">Semua status</option>
                <option value="active">Aktif</option>
                <option value="archived">Diarsipkan</option>
              </Select>
              <Select
                className="w-full"
                wrapperClassName="min-w-0 sm:col-span-2 lg:col-span-3"
                value={`${sortBy}:${sortDir}`}
                onChange={(event) => {
                  setPage(1);
                  const [by, dir] = event.target.value.split(':') as [
                    typeof sortBy,
                    typeof sortDir,
                  ];
                  setSortBy(by);
                  setSortDir(dir);
                }}
                aria-label="Urutkan"
              >
                <option value="name:asc">Nama A–Z</option>
                <option value="name:desc">Nama Z–A</option>
                <option value="priceCredits:asc">Harga terendah</option>
                <option value="priceCredits:desc">Harga tertinggi</option>
                <option value="createdAt:desc">Terbaru</option>
                <option value="createdAt:asc">Terlama</option>
              </Select>
            </div>
          </ListToolbar>
        </CardHeader>
        <CardContent>
          {productsQuery.isLoading ? (
            <SkeletonRows rows={6} />
          ) : productsQuery.isError ? (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {getApiErrorMessage(productsQuery.error, 'Gagal memuat katalog produk.')}
            </div>
          ) : products.length ? (
            <>
              <TableWrap>
                <Table>
                  <THead>
                    <TR>
                      <TH>Produk</TH>
                      <TH>Kategori</TH>
                      <TH>Status</TH>
                      <TH className="text-right">Harga</TH>
                      <TH className="text-right">Aksi</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {products.map((product) => (
                      <TR key={product.id}>
                        <TD>
                          <p className="font-medium text-foreground">{product.name}</p>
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
                        <TD>
                          <Badge variant={product.isActive ? 'success' : 'outline'}>
                            {product.isActive ? 'Aktif' : 'Diarsipkan'}
                          </Badge>
                        </TD>
                        <TD className="text-right">
                          <p className="font-semibold tabular-nums">
                            {product.priceCredits.toLocaleString('id-ID')} credit
                          </p>
                          {rupiahPerCredit && (
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {formatRupiah(product.priceCredits * rupiahPerCredit)}
                            </p>
                          )}
                        </TD>
                        <TD>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Ubah ${product.name}`}
                              onClick={() => openEditProduct(product)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            {product.isActive && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Arsipkan ${product.name}`}
                                disabled={archiveMutation.isPending}
                                onClick={() => {
                                  if (window.confirm(`Arsipkan produk ${product.name}?`))
                                    archiveMutation.mutate(product.id);
                                }}
                              >
                                <Trash2 className="h-4 w-4 text-error-text" />
                              </Button>
                            )}
                          </div>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableWrap>
              <div className="pt-4">
                <Pagination
                  meta={meta}
                  itemLabel="produk"
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPage(1);
                    setPageSize(size);
                  }}
                />
              </div>
            </>
          ) : (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title={
                search || categoryFilter || statusFilter !== 'all'
                  ? 'Tidak ada produk yang cocok'
                  : 'Belum ada produk'
              }
              description={
                search || categoryFilter || statusFilter !== 'all'
                  ? 'Coba ubah kata kunci atau filter.'
                  : 'Tambahkan produk dan harga jual untuk mulai menerima pesanan.'
              }
              action={
                !(search || categoryFilter || statusFilter !== 'all') ? (
                  <Button size="sm" onClick={openNewProduct}>
                    <Plus className="h-4 w-4" /> Tambah produk
                  </Button>
                ) : undefined
              }
            />
          )}
          {archiveMutation.isError && (
            <p className="mt-3 text-sm text-error-text">
              {getApiErrorMessage(archiveMutation.error, 'Gagal mengarsipkan produk.')}
            </p>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingProduct ? 'Ubah produk' : 'Tambah produk'}
        description="Harga disimpan dalam credit. Setara Rupiah dihitung dari pengaturan nilai credit."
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
          <div className="space-y-1.5">
            <Label htmlFor="product-name">Nama produk</Label>
            <Input
              id="product-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              maxLength={120}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="product-provider-id">Provider ID</Label>
            <Input
              id="product-provider-id"
              value={form.providerId}
              onChange={(event) => setForm({ ...form, providerId: event.target.value })}
              maxLength={100}
              required
            />
            <p className="text-xs text-muted-foreground">
              Gunakan nama source (freepik, shutterstock, envato) untuk harga default seluruh opsi
              source itu, &lt;source&gt;:stable untuk varian premium, atau UUID provider untuk harga
              per produk spesifik.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="product-category">Kategori</Label>
              <Select
                id="product-category"
                value={form.categoryId}
                onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
              >
                <option value="">Tanpa kategori</option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
              {categoriesQuery.isLoading && (
                <p className="text-xs text-muted-foreground">Memuat kategori...</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-price">Harga jual (credit)</Label>
              <Input
                id="product-price"
                type="number"
                min="1"
                step="1"
                value={form.priceCredits}
                onChange={(event) => setForm({ ...form, priceCredits: event.target.value })}
                required
              />
              {rupiahPerCredit && (
                <p className="text-xs text-muted-foreground">
                  Setara {formatRupiah((Number(form.priceCredits) || 0) * rupiahPerCredit)}
                </p>
              )}
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
            />
            Produk aktif untuk order baru
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan produk'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        title="Kelola kategori"
        description="Kategori dipakai untuk mengelompokkan produk di katalog. Kategori tidak bisa dihapus selama masih dipakai produk."
      >
        <div className="space-y-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (newCategoryName.trim()) createCategoryMutation.mutate(newCategoryName);
            }}
            className="flex gap-2"
          >
            <Input
              value={newCategoryName}
              onChange={(event) => setNewCategoryName(event.target.value)}
              placeholder="Nama kategori baru"
              maxLength={80}
            />
            <Button
              type="submit"
              disabled={createCategoryMutation.isPending || !newCategoryName.trim()}
            >
              <Plus className="h-4 w-4" /> Tambah
            </Button>
          </form>
          {createCategoryMutation.isError && (
            <p className="text-sm text-error-text">
              {getApiErrorMessage(createCategoryMutation.error, 'Gagal menambah kategori.')}
            </p>
          )}
          <div className="divide-y divide-border/70 rounded-xl border border-border">
            {categories.map((category) => (
              <div key={category.id} className="flex items-center gap-2 px-3 py-2.5">
                {editingCategoryId === category.id ? (
                  <>
                    <Input
                      value={editingCategoryName}
                      onChange={(event) => setEditingCategoryName(event.target.value)}
                      maxLength={80}
                      className="h-8"
                    />
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Simpan nama kategori"
                      disabled={updateCategoryMutation.isPending || !editingCategoryName.trim()}
                      onClick={() =>
                        updateCategoryMutation.mutate({
                          id: category.id,
                          name: editingCategoryName,
                        })
                      }
                    >
                      <Check className="h-4 w-4 text-success-text" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Batal rename"
                      onClick={() => setEditingCategoryId(null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="flex-1 truncate text-sm font-medium">{category.name}</p>
                    <span className="text-xs text-muted-foreground">
                      {category._count?.products ?? 0} produk
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Ubah nama ${category.name}`}
                      onClick={() => {
                        setEditingCategoryId(category.id);
                        setEditingCategoryName(category.name);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Hapus ${category.name}`}
                      disabled={deleteCategoryMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Hapus kategori ${category.name}?`))
                          deleteCategoryMutation.mutate(category.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-error-text" />
                    </Button>
                  </>
                )}
              </div>
            ))}
            {!categories.length && (
              <p className="px-3 py-4 text-sm text-muted-foreground">Belum ada kategori.</p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
