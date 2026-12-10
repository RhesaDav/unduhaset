import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Headset, Send, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ApiResponse, ChatMessageItem, ChatUserPayload } from '@/types/api';

const CONVERSATION_KEY = ['chat', 'conversation'] as const;
const UNREAD_KEY = ['chat', 'unread-count'] as const;

const EMOJIS = ['😀', '😂', '🙂', '😍', '👍', '🙏', '🎉', '😅', '😢', '🔥'];

function formatTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(value),
  );
}

export function ChatWidget() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const unreadQuery = useQuery({
    queryKey: UNREAD_KEY,
    queryFn: async () =>
      (await api.get<ApiResponse<{ count: number }>>('/chat/unread-count')).data.data.count,
    staleTime: 30_000,
  });

  const conversationQuery = useQuery({
    queryKey: CONVERSATION_KEY,
    queryFn: async () => (await api.get<ApiResponse<ChatUserPayload>>('/chat')).data.data,
    enabled: open,
    staleTime: 10_000,
  });

  const markRead = useMutation({
    mutationFn: async () => api.post('/chat/read'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: UNREAD_KEY });
    },
  });

  const send = useMutation({
    mutationFn: async (body: string) =>
      (await api.post<ApiResponse<ChatMessageItem>>('/chat/messages', { body })).data.data,
    onSuccess: () => {
      setText('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: CONVERSATION_KEY });
      void queryClient.invalidateQueries({ queryKey: UNREAD_KEY });
    },
    onError: () => setError('Pesan gagal terkirim. Coba lagi.'),
  });

  const messages = conversationQuery.data?.messages ?? [];
  const lastMessageId = messages.at(-1)?.id;
  const unread = unreadQuery.data ?? 0;

  useEffect(() => {
    if (!open) return;
    markRead.mutate();
    // Only when the panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !lastMessageId) return;
    markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessageId, open]);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [open, messages.length]);

  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    if (body.length > 2000) {
      setError('Pesan maksimal 2000 karakter.');
      return;
    }
    send.mutate(body);
  };

  if (!user) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed bottom-24 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform hover:scale-105 active:scale-95 lg:bottom-6 lg:right-6"
        aria-label={unread > 0 ? `Buka chat, ${unread} pesan baru` : 'Buka chat customer service'}
      >
        <Headset className="h-5 w-5" />
        {unread > 0 && !open && (
          <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-error px-1 text-[0.6rem] font-bold leading-5 text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="fixed bottom-40 right-4 z-40 flex h-[min(30rem,70vh)] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl lg:bottom-24 lg:right-6"
            role="dialog"
            aria-label="Chat customer service"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-primary-soft/50 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Headset className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">Customer Service</p>
                  <p className="text-[0.65rem] text-muted-foreground">Balasan pada jam kerja</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Tutup chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
              {conversationQuery.isLoading && (
                <p className="py-6 text-center text-xs text-muted-foreground">Memuat percakapan…</p>
              )}
              {!conversationQuery.isLoading && messages.length === 0 && (
                <p className="mx-auto max-w-[16rem] rounded-xl bg-muted px-3 py-2 text-center text-xs text-muted-foreground">
                  Halo! Ada yang bisa kami bantu? Tulis pesan Anda di bawah.
                </p>
              )}
              {messages.map((message) => {
                const mine = message.senderId === user.id;
                return (
                  <div
                    key={message.id}
                    className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}
                  >
                    <div
                      className={cn(
                        'max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm',
                        mine
                          ? 'rounded-br-sm bg-primary text-primary-foreground'
                          : 'rounded-bl-sm bg-muted text-foreground',
                      )}
                    >
                      {message.body}
                    </div>
                    <span className="mt-0.5 px-1 text-[0.6rem] text-muted-foreground/80">
                      {formatTime(message.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border px-3 py-2">
              <div className="mb-1.5 flex flex-wrap gap-0.5">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setText((value) => value + emoji)}
                    className="rounded-md px-1 py-0.5 text-base transition-colors hover:bg-accent"
                    aria-label={`Sisipkan ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              {error && <p className="mb-1 text-xs text-error-text">{error}</p>}
              <div className="flex items-end gap-2">
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      submit();
                    }
                  }}
                  rows={1}
                  maxLength={2000}
                  placeholder="Tulis pesan…"
                  className="max-h-24 min-h-10 flex-1 resize-none rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                />
                <button
                  type="button"
                  onClick={submit}
                  disabled={send.isPending || text.trim().length === 0}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
                  aria-label="Kirim pesan"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
