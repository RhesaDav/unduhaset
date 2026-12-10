import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, Headset, Inbox, Lock, MessageSquare, Search, Send, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { ListToolbar } from '@/components/ui/list-toolbar';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useClampPage } from '@/hooks/useClampPage';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type {
  AdminChatConversation,
  AdminChatConversationDetail,
  ApiResponse,
  PaginationMeta,
} from '@/types/api';

const EMOJIS = ['😀', '🙂', '👍', '🙏', '🎉', '😅', '🔥'];

function formatRelative(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} mnt`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} hr`;
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'short' }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

function roleVariant(role: string): 'default' | 'secondary' | 'outline' | 'success' {
  if (role === 'merchant') return 'secondary';
  if (role === 'admin') return 'success';
  return 'outline';
}

export function AdminSupportPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [status, setStatus] = useState<'open' | 'closed' | 'all'>('open');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const unreadQuery = useQuery({
    queryKey: ['admin-chat', 'unread-count'],
    queryFn: async () =>
      (await api.get<ApiResponse<{ count: number }>>('/chat/admin/unread-count')).data.data.count,
    staleTime: 30_000,
  });

  const listQuery = useQuery({
    queryKey: ['admin-chat', 'conversations', page, pageSize, status, search],
    queryFn: async () => {
      const res = await api.get<ApiResponse<AdminChatConversation[]>>('/chat/admin/conversations', {
        params: {
          page,
          limit: pageSize,
          status,
          ...(search ? { search } : {}),
        },
      });
      return { items: res.data.data, meta: res.data.meta as PaginationMeta };
    },
  });

  const detailQuery = useQuery({
    queryKey: ['admin-chat', 'conversation', selectedId],
    queryFn: async () => {
      const data = (
        await api.get<ApiResponse<AdminChatConversationDetail>>(
          `/chat/admin/conversations/${selectedId}`,
        )
      ).data.data;
      // Opening a thread clears its unread counter on the server, so refresh the
      // list badges once the detail request has landed.
      void queryClient.invalidateQueries({ queryKey: ['admin-chat', 'conversations'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-chat', 'unread-count'] });
      return data;
    },
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    if (selectedId) {
      void queryClient.invalidateQueries({ queryKey: ['admin-chat', 'conversations'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-chat', 'unread-count'] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const claim = useMutation({
    mutationFn: async (id: string) => api.post(`/chat/admin/conversations/${id}/claim`),
    onSuccess: () => {
      setClaimError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-chat'] });
    },
    onError: (error) => setClaimError(getApiErrorMessage(error, 'Gagal mengklaim percakapan.')),
  });

  const close = useMutation({
    mutationFn: async (id: string) => api.post(`/chat/admin/conversations/${id}/close`),
    onSuccess: () => {
      setClaimError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-chat'] });
    },
    onError: (error) => setClaimError(getApiErrorMessage(error, 'Gagal menutup percakapan.')),
  });

  const send = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) =>
      api.post(`/chat/admin/conversations/${id}/messages`, { body }),
    onSuccess: () => {
      setText('');
      setSendError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-chat'] });
    },
    onError: (error) => setSendError(getApiErrorMessage(error, 'Pesan gagal terkirim.')),
  });

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const firstConversationId = items[0]?.id;
  useClampPage(page, setPage, meta?.totalPages);
  const detail = detailQuery.data;
  const messages = detail?.messages ?? [];
  const conversation = detail?.conversation;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, selectedId]);

  useEffect(() => {
    if (!selectedId && firstConversationId) setSelectedId(firstConversationId);
  }, [firstConversationId, selectedId]);

  const submit = () => {
    if (!selectedId) return;
    const body = text.trim();
    if (!body || send.isPending) return;
    send.mutate({ id: selectedId, body });
  };

  const unread = unreadQuery.data ?? 0;
  const assignedToMe = conversation?.assignedToId === user?.id;
  const canReply =
    conversation?.status === 'open' &&
    (!conversation?.assignedToId || conversation?.assignedToId === user?.id);

  return (
    <div>
      <PageHeader
        eyebrow="Customer service"
        title="Inbox bantuan"
        description="Satu kotak masuk bersama untuk semua percakapan member dan merchant."
        actions={
          <Badge variant={unread > 0 ? 'default' : 'outline'} className="h-8 px-3 text-sm">
            <Inbox className="h-4 w-4" /> {unread} belum dibaca
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[21rem_1fr]">
        <div className="space-y-3">
          <ListToolbar className="sm:grid-cols-2 lg:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="support-search" className="sr-only">
                Cari pengguna
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="support-search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Cari nama atau email…"
                  className="pl-9"
                />
              </div>
            </div>
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as 'open' | 'closed' | 'all');
                setPage(1);
                setSelectedId(null);
              }}
              aria-label="Filter status percakapan"
            >
              <option value="open">Terbuka</option>
              <option value="closed">Ditutup</option>
              <option value="all">Semua</option>
            </Select>
          </ListToolbar>

          <Card className="overflow-hidden">
            {listQuery.isLoading ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="p-3">
                <EmptyState
                  icon={<MessageSquare className="h-5 w-5" />}
                  title="Belum ada percakapan"
                  description="Percakapan baru akan muncul di sini."
                />
              </div>
            ) : (
              <ul className="max-h-[32rem] divide-y divide-border/70 overflow-y-auto">
                {items.map((conversationItem) => {
                  const active = conversationItem.id === selectedId;
                  return (
                    <li key={conversationItem.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(conversationItem.id)}
                        className={cn(
                          'flex w-full flex-col gap-1 px-3.5 py-3 text-left transition-colors',
                          active ? 'bg-primary-soft/60' : 'hover:bg-accent',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-foreground">
                              {conversationItem.user.name}
                            </span>
                            <Badge
                              variant={roleVariant(conversationItem.user.role.name)}
                              className="shrink-0 px-1.5 py-0 text-[0.55rem] uppercase"
                            >
                              {conversationItem.user.role.name}
                            </Badge>
                          </span>
                          <span className="shrink-0 text-[0.65rem] text-muted-foreground">
                            {formatRelative(conversationItem.lastMessageAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs text-muted-foreground">
                            {conversationItem.lastMessage?.body ?? 'Belum ada pesan'}
                          </span>
                          {conversationItem.adminUnread > 0 && (
                            <span className="flex min-w-4.5 shrink-0 items-center justify-center rounded-full bg-error px-1 text-[0.6rem] font-bold leading-4.5 text-white">
                              {conversationItem.adminUnread}
                            </span>
                          )}
                        </div>
                        {conversationItem.assignedTo && (
                          <span className="text-[0.62rem] text-primary">
                            Ditangani {conversationItem.assignedTo.name}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {meta && (
            <Pagination
              meta={meta}
              itemLabel="percakapan"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
        </div>

        <Card className="flex min-h-[28rem] flex-col overflow-hidden">
          {!selectedId ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                icon={<Headset className="h-5 w-5" />}
                title="Pilih percakapan"
                description="Pilih salah satu percakapan di kiri untuk mulai membalas."
              />
            </div>
          ) : detailQuery.isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-3/4" />
            </div>
          ) : detailQuery.isError || !conversation ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                icon={<X className="h-5 w-5" />}
                title="Percakapan tidak ditemukan"
                description="Percakapan mungkin sudah dihapus."
              />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {conversation.user.name}
                    </p>
                    <Badge
                      variant={roleVariant(conversation.user.role.name)}
                      className="px-1.5 py-0 text-[0.55rem] uppercase"
                    >
                      {conversation.user.role.name}
                    </Badge>
                    <Badge
                      variant={conversation.status === 'open' ? 'success' : 'outline'}
                      className="px-1.5 py-0 text-[0.55rem]"
                    >
                      {conversation.status === 'open' ? 'Terbuka' : 'Ditutup'}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {conversation.user.email}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {conversation.status === 'open' && !assignedToMe && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => claim.mutate(conversation.id)}
                      disabled={claim.isPending}
                    >
                      <CheckCheck className="h-4 w-4" /> Klaim
                    </Button>
                  )}
                  {assignedToMe && (
                    <Badge variant="default" className="h-7">
                      Ditangani Anda
                    </Badge>
                  )}
                  {conversation.status === 'open' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => close.mutate(conversation.id)}
                      disabled={close.isPending}
                    >
                      <Lock className="h-4 w-4" /> Tutup
                    </Button>
                  )}
                </div>
              </div>

              {claimError && (
                <p className="border-b border-error-soft bg-error-soft px-4 py-2 text-xs text-error-text">
                  {claimError}
                </p>
              )}

              <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {messages.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Belum ada pesan pada percakapan ini.
                  </p>
                )}
                {messages.map((message) => {
                  const mine = message.senderId === user?.id;
                  return (
                    <div
                      key={message.id}
                      className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}
                    >
                      <div
                        className={cn(
                          'max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm',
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

              <div className="border-t border-border px-4 py-3">
                {sendError && <p className="mb-1.5 text-xs text-error-text">{sendError}</p>}
                {!canReply ? (
                  <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                    {conversation.status === 'closed'
                      ? 'Percakapan sudah ditutup.'
                      : `Percakapan sedang ditangani ${
                          conversation.assignedTo?.name ?? 'admin lain'
                        }.`}
                  </p>
                ) : (
                  <>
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
                        placeholder="Tulis balasan…"
                        className="max-h-28 min-h-10 flex-1 resize-none rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                      />
                      <Button
                        onClick={submit}
                        disabled={send.isPending || text.trim().length === 0}
                        size="icon"
                        aria-label="Kirim balasan"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
