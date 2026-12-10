import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ApiResponse, NotificationItem } from '@/types/api';

const UNREAD_KEY = ['notifications', 'unread-count'] as const;
const LIST_KEY = ['notifications', 'list'] as const;

function timeAgo(value: string): string {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return 'Baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value));
}

export function NotificationBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  const unreadQuery = useQuery({
    queryKey: UNREAD_KEY,
    queryFn: async () =>
      (await api.get<ApiResponse<{ count: number }>>('/notifications/unread-count')).data.data
        .count,
    staleTime: 30_000,
  });

  const listQuery = useQuery({
    queryKey: [...LIST_KEY, 1, 6, false],
    queryFn: async () =>
      (
        await api.get<ApiResponse<NotificationItem[]>>('/notifications', {
          params: { page: 1, limit: 6, unreadOnly: false },
        })
      ).data.data,
    enabled: open,
    staleTime: 15_000,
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

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unread = unreadQuery.data ?? 0;
  const items = listQuery.data ?? [];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={unread > 0 ? `${unread} notifikasi belum dibaca` : 'Notifikasi'}
        className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:border-input hover:text-foreground"
      >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-4.5 items-center justify-center rounded-full bg-error px-1 text-[0.6rem] font-bold leading-4.5 text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={reduceMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="absolute right-0 top-11 z-50 w-[min(22rem,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-foreground">Notifikasi</p>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markAll.mutate()}
                  disabled={markAll.isPending}
                  className="flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary-hover disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Tandai semua
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto">
              {listQuery.isLoading && (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">Memuat…</p>
              )}
              {!listQuery.isLoading && items.length === 0 && (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  Belum ada notifikasi.
                </p>
              )}
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (!item.readAt) markRead.mutate(item.id);
                  }}
                  className={cn(
                    'flex w-full flex-col gap-0.5 border-b border-border/60 px-4 py-3 text-left transition-colors last:border-0 hover:bg-accent',
                    !item.readAt && 'bg-primary-soft/40',
                  )}
                >
                  <span className="flex items-center gap-2">
                    {!item.readAt && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                    <span className="truncate text-sm font-semibold text-foreground">
                      {item.title}
                    </span>
                  </span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{item.body}</span>
                  <span className="text-[0.65rem] text-muted-foreground/80">
                    {timeAgo(item.createdAt)}
                  </span>
                </button>
              ))}
            </div>

            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="block border-t border-border px-4 py-2.5 text-center text-sm font-medium text-primary transition-colors hover:bg-accent"
            >
              Lihat semua notifikasi
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
