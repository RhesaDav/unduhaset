import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { Bell, BellRing, CheckCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { staggerContainer, staggerItem } from '@/lib/motion';
import type { ApiResponse, NotificationItem, PaginationMeta } from '@/types/api';

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['notifications', 'list', page, pageSize, unreadOnly],
    queryFn: async () => {
      const res = await api.get<ApiResponse<NotificationItem[]>>('/notifications', {
        params: { page, limit: pageSize, unreadOnly },
      });
      return { items: res.data.data, meta: res.data.meta as PaginationMeta };
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAll = useMutation({
    mutationFn: async () => api.post('/notifications/read-all'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const items = data?.items ?? [];
  const meta = data?.meta;

  return (
    <div>
      <PageHeader
        eyebrow="Kotak masuk"
        title="Notifikasi"
        description="Pemberitahuan top up, unduhan, bonus referral, dan aktivitas akun Anda."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={unreadOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setUnreadOnly((value) => !value);
                setPage(1);
              }}
            >
              <BellRing className="h-4 w-4" /> {unreadOnly ? 'Hanya belum dibaca' : 'Semua'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAll.mutate()}
              disabled={markAll.isPending}
            >
              <CheckCheck className="h-4 w-4" /> Tandai semua dibaca
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="Gagal memuat notifikasi"
          description="Silakan muat ulang halaman ini."
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={unreadOnly ? 'Tidak ada notifikasi belum dibaca' : 'Belum ada notifikasi'}
          description="Notifikasi akan muncul di sini saat ada aktivitas baru."
        />
      ) : (
        <motion.ul
          variants={staggerContainer}
          initial={reduceMotion ? false : 'hidden'}
          animate="show"
          className="space-y-2"
        >
          {items.map((item) => (
            <motion.li key={item.id} variants={staggerItem}>
              <Card
                className={cn(
                  'flex items-start gap-3 p-4 transition-colors',
                  !item.readAt && 'border-primary/40 bg-primary-soft/30',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                    item.readAt
                      ? 'bg-muted text-muted-foreground'
                      : 'bg-primary-soft text-primary-soft-foreground',
                  )}
                >
                  <Bell className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    {!item.readAt && (
                      <Badge variant="default" className="text-[0.6rem]">
                        Baru
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground/80">
                    {formatDate(item.createdAt)}
                  </p>
                </div>
                {!item.readAt && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => markRead.mutate(item.id)}
                    disabled={markRead.isPending}
                  >
                    Tandai dibaca
                  </Button>
                )}
              </Card>
            </motion.li>
          ))}
        </motion.ul>
      )}

      {meta && (
        <div className="mt-4">
          <Pagination
            meta={meta}
            itemLabel="notifikasi"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}
    </div>
  );
}
