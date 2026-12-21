import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, MessageCircle, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { RealtimeContext } from '@/hooks/useRealtime';
import { appConfig } from '@/config/env';
import { cn } from '@/lib/utils';

interface ToastItem {
  id: number;
  title: string;
  body: string;
  kind: 'notification' | 'chat';
}

const MAX_RECONNECT_DELAY = 30_000;
const TOAST_TTL = 6_000;

interface NotificationEvent {
  id: string;
  type: string;
  title: string;
  body: string;
}

interface ChatMessageEvent {
  senderId: string;
  body: string;
  senderIsAdmin?: boolean;
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const sourceRef = useRef<EventSource | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptsRef = useRef(0);
  const toastIdRef = useRef(1);
  const reduceMotion = useReducedMotion();
  const isAdmin = user?.permissions.includes('chat:manage') ?? false;

  const dismissToast = useCallback((id: number) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, body: string, kind: ToastItem['kind']) => {
      const id = toastIdRef.current++;
      setToasts((items) => [...items.slice(-3), { id, title, body, kind }]);
      setTimeout(() => dismissToast(id), TOAST_TTL);
    },
    [dismissToast],
  );

  const invalidateChat = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['chat'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-chat'] });
  }, [queryClient]);

  useEffect(() => {
    if (!isAuthenticated) {
      setConnected(false);
      return;
    }

    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const source = new EventSource(`${appConfig.apiUrl}/realtime/stream`, {
        withCredentials: true,
      });
      sourceRef.current = source;

      source.addEventListener('connected', () => {
        attemptsRef.current = 0;
        setConnected(true);
        // A reconnect may have missed events; refetch everything realtime-driven.
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
        invalidateChat();
      });

      source.addEventListener('notification.created', (event) => {
        const payload = JSON.parse((event as MessageEvent).data) as NotificationEvent;
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
        // Domain notifications (wallet, orders) change balances and history too.
        void queryClient.invalidateQueries({ queryKey: ['wallet'] });
        void queryClient.invalidateQueries({ queryKey: ['wallet-topups'] });
        void queryClient.invalidateQueries({ queryKey: ['wallet-topup'] });
        void queryClient.invalidateQueries({ queryKey: ['bundle-purchase'] });
        void queryClient.invalidateQueries({ queryKey: ['bundle-purchases'] });
        void queryClient.invalidateQueries({ queryKey: ['my-bundle-entitlements'] });
        void queryClient.invalidateQueries({ queryKey: ['download-history'] });
        void queryClient.invalidateQueries({ queryKey: ['overview-stats'] });
        void queryClient.invalidateQueries({ queryKey: ['referral-summary'] });
        void queryClient.invalidateQueries({ queryKey: ['daily-reward-status'] });
        // Chat notifications also arrive as `chat.message.created`, which owns
        // the toast; toasting here would show the same message twice.
        if (payload.type === 'chat.message') return;
        pushToast(payload.title, payload.body, 'notification');
      });

      source.addEventListener('chat.message.created', (event) => {
        const payload = JSON.parse((event as MessageEvent).data) as ChatMessageEvent;
        invalidateChat();
        if (payload.senderId === user?.id) return;
        pushToast(
          'Pesan baru',
          isAdmin
            ? payload.senderIsAdmin
              ? 'Balasan baru dikirim ke salah satu percakapan.'
              : 'Ada pesan baru dari member.'
            : 'Customer service mengirim pesan baru.',
          'chat',
        );
      });

      source.addEventListener('chat.conversation.updated', () => {
        invalidateChat();
      });

      source.onerror = () => {
        source.close();
        if (sourceRef.current === source) sourceRef.current = null;
        setConnected(false);
        if (disposed) return;
        const delay = Math.min(1000 * 2 ** attemptsRef.current, MAX_RECONNECT_DELAY);
        attemptsRef.current += 1;
        retryTimerRef.current = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      sourceRef.current?.close();
      sourceRef.current = null;
      setConnected(false);
    };
  }, [isAuthenticated, user?.id, isAdmin, queryClient, invalidateChat, pushToast]);

  const contextValue = useMemo(() => ({ connected }), [connected]);

  return (
    <RealtimeContext.Provider value={contextValue}>
      {children}
      <div
        className="pointer-events-none fixed bottom-24 right-4 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 lg:bottom-6 lg:right-6"
        role="status"
        aria-live="polite"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const Icon = toast.kind === 'chat' ? MessageCircle : Bell;
            return (
              <motion.div
                key={toast.id}
                layout
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: 24 }}
                transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                className="pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-popover p-3.5 shadow-lg"
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                    toast.kind === 'chat'
                      ? 'bg-accent-soft text-emerald-600'
                      : 'bg-primary-soft text-primary-soft-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{toast.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{toast.body}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  aria-label="Tutup notifikasi"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </RealtimeContext.Provider>
  );
}
