import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Wallet } from 'lucide-react';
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
import type { AdminWalletItem, ApiResponse, PaginationMeta } from '@/types/api';

const PAGE_SIZE = 20;

export function AdminWalletsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'email' | 'balance'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedUser, setSelectedUser] = useState<AdminWalletItem | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const {
    data: walletsRes,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['admin-wallets', page, pageSize, search, sortBy, sortDir],
    queryFn: async () =>
      (
        await api.get<ApiResponse<AdminWalletItem[]>>('/wallet/admin', {
          params: { page, limit: pageSize, search, sortBy, sortDir },
        })
      ).data,
  });

  const users = walletsRes?.data ?? [];
  const meta = walletsRes?.meta as PaginationMeta | undefined;
  useClampPage(page, setPage, meta?.totalPages);

  const adjustMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) return;
      await api.post(`/wallet/admin/${selectedUser.id}/adjustments`, {
        amount: Number(amount),
        note,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-wallets'] });
      setSelectedUser(null);
      setAmount('');
      setNote('');
      setFormError(null);
    },
    onError: (adjustError) =>
      setFormError(getApiErrorMessage(adjustError, 'Gagal menambah kredit.')),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Dompet pengguna"
        description="Penyesuaian saldo manual untuk operasional dan masa uji coba."
      />

      <Card>
        <CardHeader className="gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                <Wallet className="h-4 w-4" />
              </span>
              Saldo kredit pengguna
            </CardTitle>
            <CardDescription className="mt-1.5">
              Setiap perubahan dicatat di ledger transaksi pengguna.
            </CardDescription>
          </div>
          <ListToolbar className="w-full">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setSearch(searchInput.trim());
              }}
              className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-7"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Cari nama atau email..."
                />
              </div>
              <Button type="submit" variant="outline" aria-label="Cari">
                Cari
              </Button>
            </form>
            <Select
              className="w-full"
              wrapperClassName="min-w-0 sm:col-span-2 lg:col-span-5"
              value={`${sortBy}:${sortDir}`}
              onChange={(event) => {
                setPage(1);
                const [by, dir] = event.target.value.split(':') as [typeof sortBy, typeof sortDir];
                setSortBy(by);
                setSortDir(dir);
              }}
              aria-label="Urutkan"
            >
              <option value="name:asc">Nama A–Z</option>
              <option value="name:desc">Nama Z–A</option>
              <option value="email:asc">Email A–Z</option>
              <option value="email:desc">Email Z–A</option>
              <option value="balance:desc">Saldo tertinggi</option>
              <option value="balance:asc">Saldo terendah</option>
            </Select>
          </ListToolbar>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <SkeletonRows rows={6} />
          ) : isError ? (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {getApiErrorMessage(error, 'Gagal memuat dompet pengguna.')}
            </div>
          ) : users.length ? (
            <>
              <TableWrap>
                <Table>
                  <THead>
                    <TR>
                      <TH>Pengguna</TH>
                      <TH className="text-right">Saldo</TH>
                      <TH className="text-right">Aksi</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {users.map((user) => (
                      <TR key={user.id}>
                        <TD>
                          <p className="truncate font-medium">{user.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.email} · {user.role.name}
                          </p>
                        </TD>
                        <TD className="text-right font-semibold tabular-nums">
                          {user.wallet?.balance.toLocaleString('id-ID') ?? '—'} kredit
                        </TD>
                        <TD className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedUser(user);
                              setFormError(null);
                            }}
                          >
                            <Plus className="h-4 w-4" /> Tambah kredit
                          </Button>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableWrap>
              <div className="pt-4">
                <Pagination
                  meta={meta}
                  itemLabel="pengguna"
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
              icon={<Wallet className="h-5 w-5" />}
              title={search ? 'Tidak ada hasil yang cocok' : 'Belum ada pengguna'}
              description={
                search
                  ? `Tidak ada pengguna untuk "${search}". Coba kata kunci lain.`
                  : 'Pengguna yang memiliki dompet akan muncul di sini.'
              }
            />
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selectedUser)}
        onOpenChange={(open) => !open && setSelectedUser(null)}
        title="Tambah kredit"
        description={
          selectedUser
            ? `Tambahkan kredit ke dompet ${selectedUser.name}. Perubahan ini langsung tercatat.`
            : undefined
        }
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setFormError(null);
            adjustMutation.mutate();
          }}
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {formError}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="credit-amount">Jumlah kredit</Label>
            <Input
              id="credit-amount"
              type="number"
              min="1"
              step="1"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="credit-note">Catatan</Label>
            <Input
              id="credit-note"
              required
              minLength={3}
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Contoh: Top up manual #INV-001"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSelectedUser(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={adjustMutation.isPending}>
              {adjustMutation.isPending ? 'Menyimpan...' : 'Tambahkan kredit'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
