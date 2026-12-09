import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonCard } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ApiResponse, PermissionItem, RoleItem } from '@/types/api';

const PERMISSION_LABELS: Record<string, string> = {
  'users:read': 'Lihat pengguna',
  'users:create': 'Tambah pengguna',
  'users:update': 'Ubah pengguna',
  'users:delete': 'Hapus pengguna',
  'roles:read': 'Lihat peran & akses',
  'roles:create': 'Buat peran',
  'roles:update': 'Ubah peran & akses',
  'roles:delete': 'Hapus peran khusus',
  'dashboard:read': 'Buka beranda',
  'downloads:create': 'Cek tautan & buat unduhan',
  'downloads:read': 'Lihat riwayat unduhan',
  'wallet:read': 'Lihat dompet sendiri',
  'wallet:manage': 'Kelola saldo pengguna',
  'products:manage': 'Kelola produk & nilai credit',
  'referrals:read': 'Lihat referral & reward',
  'referrals:manage': 'Atur bonus & komisi',
  'pricing:manage': 'Pengaturan harga lama (nonaktif)',
};

const OBSOLETE_PERMISSION_NAMES = new Set(['pricing:manage']);

const PERMISSION_GROUP_ORDER = [
  'Penggunaan layanan',
  'Produk & saldo',
  'Referral & partner',
  'Akun pengguna',
  'Akses sistem',
  'Lainnya',
];

function permissionGroup(name: string) {
  const prefix = name.split(':')[0];
  if (prefix === 'dashboard' || prefix === 'downloads') return 'Penggunaan layanan';
  if (prefix === 'wallet' || prefix === 'products' || prefix === 'pricing') return 'Produk & saldo';
  if (prefix === 'referrals') return 'Referral & partner';
  if (prefix === 'users') return 'Akun pengguna';
  if (prefix === 'roles') return 'Akses sistem';
  return 'Lainnya';
}

function groupPermissions<T extends { name: string }>(permissions: T[]) {
  const groups = new Map<string, T[]>();
  for (const permission of permissions) {
    const group = permissionGroup(permission.name);
    groups.set(group, [...(groups.get(group) ?? []), permission]);
  }
  return PERMISSION_GROUP_ORDER.flatMap((name) => {
    const items = groups.get(name);
    return items?.length ? [{ name, items }] : [];
  });
}

function roleLabel(name: string) {
  if (name === 'admin') return 'Administrator';
  if (name === 'merchant') return 'Partner / Merchant';
  if (name === 'member') return 'Member';
  return name.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function permissionLabel(permission: PermissionItem) {
  return PERMISSION_LABELS[permission.name] ?? permission.description ?? permission.name;
}

const roleFormSchema = z.object({
  name: z.string().min(2, 'Nama peran minimal 2 karakter'),
  description: z.string().optional(),
  permissionIds: z.array(z.string()),
});

type RoleFormValues = z.infer<typeof roleFormSchema>;

export function RolesPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const canCreate = hasPermission('roles:create');
  const canUpdate = hasPermission('roles:update');
  const canDelete = hasPermission('roles:delete');

  const {
    data: roles,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<RoleItem[]>>('/roles');
      return res.data.data;
    },
  });

  const { data: permissions } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<PermissionItem[]>>('/roles/permissions');
      return res.data.data;
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: { name: '', description: '', permissionIds: [] },
  });

  const selectedPermissions = watch('permissionIds');

  const togglePermission = (id: string) => {
    const current = selectedPermissions ?? [];
    if (current.includes(id)) {
      setValue(
        'permissionIds',
        current.filter((p) => p !== id),
      );
    } else {
      setValue('permissionIds', [...current, id]);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (values: RoleFormValues) => {
      if (editingRole) {
        await api.patch(`/roles/${editingRole.id}`, values);
      } else {
        await api.post('/roles', values);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      setModalOpen(false);
      setEditingRole(null);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err, 'Gagal menyimpan peran'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/roles/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
  });

  const openCreateModal = () => {
    setEditingRole(null);
    setFormError(null);
    reset({ name: '', description: '', permissionIds: [] });
    setModalOpen(true);
  };

  const openEditModal = (role: RoleItem) => {
    setEditingRole(role);
    setFormError(null);
    reset({
      name: role.name,
      description: role.description ?? '',
      permissionIds: role.permissions
        .filter((permission) => !OBSOLETE_PERMISSION_NAMES.has(permission.name))
        .map((permission) => permission.id),
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Peran & akses"
        description="Atur halaman dan tindakan yang dapat digunakan tiap jenis akun."
        actions={
          canCreate ? (
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Tambah peran
            </Button>
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonCard key={index} className="h-56" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
          {getApiErrorMessage(error, 'Gagal memuat peran.')}
        </div>
      ) : roles?.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {roles.map((role) => (
            <Card key={role.id} className="transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    <CardTitle>{roleLabel(role.name)}</CardTitle>
                    {role.isSystem && <Badge variant="outline">Bawaan</Badge>}
                  </div>
                  <CardDescription className="mt-2">
                    {role.description || 'Tanpa deskripsi'} · {role.userCount} pengguna ·{' '}
                    {
                      role.permissions.filter(
                        (permission) => !OBSOLETE_PERMISSION_NAMES.has(permission.name),
                      ).length
                    }{' '}
                    akses
                  </CardDescription>
                </div>
                <div className="flex gap-1">
                  {canUpdate && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Ubah ${roleLabel(role.name)}`}
                      onClick={() => openEditModal(role)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  {canDelete && !role.isSystem && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Hapus ${roleLabel(role.name)}`}
                      onClick={() => {
                        if (window.confirm(`Hapus peran "${roleLabel(role.name)}"?`)) {
                          deleteMutation.mutate(role.id);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-error-text" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {role.permissions.length > 0 ? (
                    groupPermissions(
                      role.permissions.filter(
                        (permission) => !OBSOLETE_PERMISSION_NAMES.has(permission.name),
                      ),
                    ).map((group) => (
                      <section key={group.name}>
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {group.name}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {group.items.map((permission) => (
                            <Badge key={permission.id} variant="secondary">
                              {permissionLabel(permission)}
                            </Badge>
                          ))}
                        </div>
                      </section>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Belum ada akses yang diberikan.
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Belum ada peran"
          description="Tambahkan peran untuk mengatur akses pengguna."
        />
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingRole ? 'Ubah peran' : 'Buat peran'}
        description={`${selectedPermissions?.length ?? 0} akses dipilih. Pilih berdasarkan bagian aplikasi.`}
        className="max-w-2xl"
      >
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="role-name">Nama peran</Label>
            <Input id="role-name" disabled={editingRole?.isSystem} {...register('name')} />
            {errors.name && <p className="text-xs text-error-text">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role-desc">Deskripsi</Label>
            <Input id="role-desc" {...register('description')} />
          </div>

          <div className="space-y-2">
            <Label>Akses aplikasi</Label>
            <div className="max-h-[26rem] space-y-4 overflow-y-auto rounded-xl border border-border/80 bg-muted/20 p-3">
              {groupPermissions(
                (permissions ?? []).filter(
                  (permission) => !OBSOLETE_PERMISSION_NAMES.has(permission.name),
                ),
              ).map((group) => (
                <fieldset key={group.name} className="space-y-2">
                  <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.name}
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {group.items.map((permission) => {
                      const checked = selectedPermissions?.includes(permission.id) ?? false;
                      return (
                        <label
                          key={permission.id}
                          className={cn(
                            'flex cursor-pointer gap-2 rounded-lg border p-2.5 text-sm transition-colors',
                            checked
                              ? 'border-primary/40 bg-primary-soft/40'
                              : 'border-border/70 bg-card hover:bg-accent/40',
                          )}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 accent-primary"
                            checked={checked}
                            onChange={() => togglePermission(permission.id)}
                          />
                          <span>
                            <span className="block font-medium text-foreground">
                              {permissionLabel(permission)}
                            </span>
                            {permission.description && (
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                {permission.description}
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan peran'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
