import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, Users as UsersIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { useAuth } from '@/hooks/useAuth';
import { useClampPage } from '@/hooks/useClampPage';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, RoleItem, UserItem } from '@/types/api';

const userFormSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Alamat email tidak valid'),
  password: z.string().optional(),
  roleId: z.string().min(1, 'Pilih salah satu peran'),
  isActive: z.boolean(),
});

type UserFormValues = z.infer<typeof userFormSchema>;

export function UsersPage() {
  const queryClient = useQueryClient();
  const { user: currentUser, hasPermission } = useAuth();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'email' | 'createdAt'>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const canCreate = hasPermission('users:create');
  const canUpdate = hasPermission('users:update');
  const canDelete = hasPermission('users:delete');

  const {
    data: usersRes,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['users', page, pageSize, search, roleFilter, statusFilter, sortBy, sortDir],
    queryFn: async () => {
      const res = await api.get<ApiResponse<UserItem[]>>('/users', {
        params: {
          page,
          limit: pageSize,
          search,
          roleId: roleFilter || undefined,
          status: statusFilter,
          sortBy,
          sortDir,
        },
      });
      return res.data;
    },
  });

  const { data: rolesRes } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<RoleItem[]>>('/roles');
      return res.data.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: { name: '', email: '', password: '', roleId: '', isActive: true },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: UserFormValues) => {
      if (editingUser) {
        const payload = { ...values };
        if (!payload.password) delete payload.password;
        await api.patch(`/users/${editingUser.id}`, payload);
      } else {
        if (!values.password || values.password.length < 8) {
          throw new Error('Password minimal 8 karakter');
        }
        await api.post('/users', values);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      setModalOpen(false);
      setEditingUser(null);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err, 'Gagal menyimpan pengguna'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const openCreateModal = () => {
    setEditingUser(null);
    setFormError(null);
    reset({
      name: '',
      email: '',
      password: '',
      roleId: rolesRes?.[0]?.id ?? '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (user: UserItem) => {
    setEditingUser(user);
    setFormError(null);
    reset({
      name: user.name,
      email: user.email,
      password: '',
      roleId: user.role.id,
      isActive: user.isActive,
    });
    setModalOpen(true);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const users = usersRes?.data ?? [];
  const meta = usersRes?.meta;

  useClampPage(page, setPage, meta?.totalPages);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Pengguna"
        description="Kelola akun pengguna dan penetapan perannya."
        actions={
          canCreate ? (
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Tambah pengguna
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-5">
          <ListToolbar>
            <form
              onSubmit={handleSearchSubmit}
              className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-3"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Cari nama atau email..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <Button type="submit" variant="outline" aria-label="Cari">
                Cari
              </Button>
            </form>
            <Select
              className="w-full"
              wrapperClassName="min-w-0 sm:col-span-1 lg:col-span-4"
              value={roleFilter}
              onChange={(event) => {
                setPage(1);
                setRoleFilter(event.target.value);
              }}
              aria-label="Filter peran"
            >
              <option value="">Semua peran</option>
              {rolesRes?.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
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
              <option value="inactive">Nonaktif</option>
            </Select>
            <Select
              className="w-full"
              wrapperClassName="min-w-0 sm:col-span-2 lg:col-span-3"
              value={`${sortBy}:${sortDir}`}
              onChange={(event) => {
                setPage(1);
                const [by, dir] = event.target.value.split(':') as [typeof sortBy, typeof sortDir];
                setSortBy(by);
                setSortDir(dir);
              }}
              aria-label="Urutkan"
            >
              <option value="createdAt:desc">Terbaru</option>
              <option value="createdAt:asc">Terlama</option>
              <option value="name:asc">Nama A–Z</option>
              <option value="name:desc">Nama Z–A</option>
              <option value="email:asc">Email A–Z</option>
              <option value="email:desc">Email Z–A</option>
            </Select>
          </ListToolbar>

          {isLoading ? (
            <SkeletonRows rows={6} />
          ) : isError ? (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {getApiErrorMessage(error, 'Gagal memuat pengguna')}
            </div>
          ) : users.length === 0 ? (
            <EmptyState
              icon={<UsersIcon className="h-5 w-5" />}
              title="Tidak ada pengguna"
              description={
                search || roleFilter || statusFilter !== 'all'
                  ? 'Coba ubah kata kunci atau filter yang dipilih.'
                  : 'Pengguna yang terdaftar akan muncul di sini.'
              }
            />
          ) : (
            <>
              <TableWrap>
                <Table>
                  <THead>
                    <TR>
                      <TH>Nama</TH>
                      <TH>Email</TH>
                      <TH>Peran</TH>
                      <TH>Status</TH>
                      {(canUpdate || canDelete) && <TH className="text-right">Aksi</TH>}
                    </TR>
                  </THead>
                  <TBody>
                    {users.map((u) => (
                      <TR key={u.id}>
                        <TD className="font-medium">{u.name}</TD>
                        <TD className="text-muted-foreground">{u.email}</TD>
                        <TD>
                          <Badge variant="secondary" className="capitalize">
                            {u.role.name}
                          </Badge>
                        </TD>
                        <TD>
                          <Badge variant={u.isActive ? 'success' : 'outline'}>
                            {u.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </TD>
                        {(canUpdate || canDelete) && (
                          <TD>
                            <div className="flex justify-end gap-1">
                              {canUpdate && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => openEditModal(u)}
                                  aria-label={`Ubah ${u.name}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {canDelete && u.id !== currentUser?.id && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => {
                                    if (window.confirm(`Hapus pengguna ${u.name}?`)) {
                                      deleteMutation.mutate(u.id);
                                    }
                                  }}
                                  aria-label={`Hapus ${u.name}`}
                                >
                                  <Trash2 className="h-4 w-4 text-error-text" />
                                </Button>
                              )}
                            </div>
                          </TD>
                        )}
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableWrap>

              <Pagination
                meta={meta}
                itemLabel="pengguna"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPage(1);
                  setPageSize(size);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingUser ? 'Ubah pengguna' : 'Tambah pengguna'}
        description={
          editingUser
            ? 'Perbarui detail pengguna dan perannya.'
            : 'Tambahkan pengguna baru ke sistem.'
        }
      >
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="user-name">Nama</Label>
            <Input id="user-name" {...register('name')} />
            {errors.name && <p className="text-xs text-error-text">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-email">Email</Label>
            <Input id="user-email" type="email" {...register('email')} />
            {errors.email && <p className="text-xs text-error-text">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-password">
              Password {editingUser && '(kosongkan jika tidak diubah)'}
            </Label>
            <Input id="user-password" type="password" {...register('password')} />
            {errors.password && (
              <p className="text-xs text-error-text">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-role">Peran</Label>
            <Select id="user-role" {...register('roleId')}>
              {rolesRes?.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </Select>
            {errors.roleId && <p className="text-xs text-error-text">{errors.roleId.message}</p>}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              id="user-active"
              type="checkbox"
              className="h-4 w-4 accent-primary"
              {...register('isActive')}
            />
            Akun aktif
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
