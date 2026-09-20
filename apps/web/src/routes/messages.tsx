import { useEffect, useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { messagesApi } from '../api/messages';
import { qk } from '../api/query-keys';
import { requireAuth } from '../lib/guards';
import { useAuth } from '../lib/auth-context';
import { cn } from '../lib/format';
import { ComposeDialog } from '../components/messages/ComposeDialog';
import { MessageList } from '../components/messages/MessageList';
import { MessageThread } from '../components/messages/MessageThread';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { ErrorState, PageHeader } from '../components/ui/States';

const FOLDERS = ['inbox', 'sent'] as const;
type Folder = (typeof FOLDERS)[number];

export const Route = createFileRoute('/messages')({
  validateSearch: z.object({
    folder: z.enum(FOLDERS).catch('inbox'),
    id: z.string().uuid().optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
  }),
  beforeLoad: ({ context, location }) => requireAuth(context.auth, location.href),
  component: MessagesPage,
});

function MessagesPage() {
  const { folder, id, page } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [composing, setComposing] = useState(false);
  const limit = 15;

  const inbox = useQuery({
    queryKey: qk.messages.inbox({ page, limit }),
    queryFn: () => messagesApi.inbox({ page, limit }),
    enabled: folder === 'inbox',
    placeholderData: keepPreviousData,
  });

  const sent = useQuery({
    queryKey: qk.messages.sent({ page, limit }),
    queryFn: () => messagesApi.sent({ page, limit }),
    enabled: folder === 'sent',
    placeholderData: keepPreviousData,
  });

  const active = folder === 'inbox' ? inbox : sent;
  const messages = active.data?.items ?? [];

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.messages.all });

  const markRead = useMutation({
    mutationFn: (messageId: string) => messagesApi.markRead(messageId),
    onSuccess: () => void invalidate(),
  });

  useEffect(() => {
    if (folder !== 'inbox' || !id) return;
    const selected = messages.find((message) => message.id === id);
    if (selected && selected.readAt === null && !markRead.isPending) {
      markRead.mutate(id);
    }
  }, [id, folder, messages]);

  const remove = useMutation({
    mutationFn: (messageId: string) => messagesApi.remove(messageId),
    onSuccess: (_result, messageId) => {
      void invalidate();
      if (messageId === id) void navigate({ search: (prev) => ({ ...prev, id: undefined }) });
    },
  });

  const select = (messageId: string) =>
    void navigate({ search: (prev) => ({ ...prev, id: messageId }) });

  const switchFolder = (next: Folder) =>
    void navigate({ search: { folder: next, page: 1, id: undefined } });

  const unread = useQuery({
    queryKey: qk.messages.unread,
    queryFn: () => messagesApi.unreadCount(),
  });

  return (
    <div>
      <PageHeader
        eyebrow="Talk"
        title="Messages"
        description="Conversations with the organizers of events you booked, and with people who booked yours."
        actions={<Button onClick={() => setComposing(true)}>New message</Button>}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div
          className={cn(
            'overflow-hidden rounded-xl bg-white shadow-subtle ring-1 ring-ink-100/70',
            id && 'hidden lg:block',
          )}
        >
          <div className="flex border-b border-ink-100">
            {FOLDERS.map((entry) => {
              const activeFolder = folder === entry;
              const count = entry === 'inbox' ? (unread.data?.unread ?? 0) : 0;
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => switchFolder(entry)}
                  className={cn(
                    'relative flex-1 px-4 py-3 text-sm font-medium capitalize transition-colors duration-200',
                    activeFolder ? 'text-ink-900' : 'text-ink-500 hover:text-ink-800',
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {entry}
                    {count > 0 && (
                      <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brass-500 px-1 text-[11px] font-semibold tabular-nums text-ink-950">
                        {count}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      'absolute inset-x-4 -bottom-px h-0.5 origin-center rounded-full bg-brass-500 transition-all duration-300',
                      activeFolder ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0',
                    )}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>

          {active.isError ? (
            <div className="p-4">
              <ErrorState error={active.error} onRetry={() => void active.refetch()} />
            </div>
          ) : (
            <MessageList
              messages={messages}
              loading={active.isPending}
              folder={folder}
              selectedId={id}
              onSelect={select}
              onDelete={(messageId) => remove.mutate(messageId)}
              deletingId={remove.isPending ? remove.variables : undefined}
            />
          )}

          {active.data && active.data.totalPages > 1 && (
            <div className="px-4 pb-4">
              <Pagination
                page={active.data.page}
                totalPages={active.data.totalPages}
                total={active.data.total}
                limit={active.data.limit}
                onPageChange={(next) =>
                  void navigate({ search: (prev) => ({ ...prev, page: next, id: undefined }) })
                }
              />
            </div>
          )}
        </div>

        <div
          className={cn(
            'min-h-[28rem] overflow-hidden rounded-xl bg-paper-50 shadow-subtle ring-1 ring-ink-100/70',
            !id && 'hidden lg:block',
          )}
        >
          {id && user ? (
            <MessageThread
              key={id}
              messageId={id}
              currentUserId={user.id}
              onClose={() => void navigate({ search: (prev) => ({ ...prev, id: undefined }) })}
            />
          ) : (
            <div className="flex h-full min-h-[28rem] flex-col items-center justify-center px-8 text-center">
              <span
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-ink-50 text-ink-300"
                aria-hidden
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-5 3v-13Z"
                  />
                </svg>
              </span>
              <p className="font-display text-[15px] font-semibold text-ink-700">
                No conversation open
              </p>
              <p className="mt-1 max-w-xs text-sm text-ink-400">
                Pick a message on the left, or start a new one.
              </p>
            </div>
          )}
        </div>
      </div>

      <ComposeDialog
        open={composing}
        onClose={() => setComposing(false)}
        onSent={(messageId) => {
          setComposing(false);
          void navigate({ search: { folder: 'sent', page: 1, id: messageId } });
        }}
      />
    </div>
  );
}