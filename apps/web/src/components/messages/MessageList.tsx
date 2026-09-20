import { MessageKind, type MessageView } from '@tedi/shared';
import { cn, formatRelative } from '../../lib/format';
import { Badge } from '../ui/Badge';
import { Skeleton } from '../ui/Spinner';
import { EmptyState } from '../ui/States';

export function MessageList({
  messages,
  loading,
  folder,
  selectedId,
  onSelect,
  onDelete,
  deletingId,
}: {
  messages: MessageView[];
  loading: boolean;
  folder: 'inbox' | 'sent';
  selectedId?: string;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  deletingId?: string;
}) {
  if (loading) {
    return (
      <div className="space-y-2 p-3">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-16" />
        ))}
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          title={folder === 'inbox' ? 'Your inbox is empty' : 'Nothing sent yet'}
          description={
            folder === 'inbox'
              ? 'Messages from organizers and attendees arrive here.'
              : 'Messages you send appear here until you delete them.'
          }
        />
      </div>
    );
  }

  return (
    <ul className="divide-y divide-ink-100/70">
      {messages.map((message) => {
        const unread = folder === 'inbox' && message.readAt === null;
        const party = folder === 'inbox' ? message.sender : message.recipient;
        const selected = message.id === selectedId;
        const broadcast = message.kind === MessageKind.EVENT_CANCELLATION;

        return (
          <li key={message.id} className="relative">
            <button
              type="button"
              onClick={() => onSelect(message.id)}
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'w-full px-4 py-3.5 pr-11 text-left transition-colors duration-200',
                selected ? 'bg-brass-50' : 'hover:bg-paper-100',
              )}
            >
              {selected && (
                <span className="absolute inset-y-0 left-0 w-0.5 bg-brass-500" aria-hidden />
              )}

              <div className="mb-1 flex items-center gap-2">
                {unread && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-brass-500"
                    aria-label="Unread"
                  />
                )}
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate text-[13px]',
                    unread ? 'font-semibold text-ink-900' : 'text-ink-600',
                  )}
                >
                  {folder === 'inbox' ? '' : 'To '}
                  {party.firstName} {party.lastName}
                </span>
                <span className="shrink-0 text-[11px] text-ink-400">
                  {formatRelative(message.createdAt)}
                </span>
              </div>

              <p
                className={cn(
                  'truncate text-sm',
                  unread ? 'font-semibold text-ink-900' : 'text-ink-700',
                )}
              >
                {message.subject}
              </p>

              <p className="mt-0.5 truncate text-xs text-ink-400">{message.body}</p>

              {(broadcast || message.eventTitle) && (
                <div className="mt-1.5 flex items-center gap-1.5">
                  {broadcast && <Badge tone="danger">Cancellation notice</Badge>}
                  {message.eventTitle && !broadcast && (
                    <span className="truncate text-[11px] text-ink-400">
                      {message.eventTitle}
                    </span>
                  )}
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => onDelete(message.id)}
              disabled={deletingId === message.id}
              aria-label={`Delete “${message.subject}”`}
              className={cn(
                'absolute right-2.5 top-3.5 flex h-7 w-7 items-center justify-center rounded-md',
                'text-ink-300 opacity-0 transition-all duration-200',
                'hover:bg-flag-50 hover:text-flag-600 focus-visible:opacity-100',
                'disabled:opacity-40',
                'group-hover:opacity-100 md:opacity-0',
                '[li:hover_&]:opacity-100',
              )}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" d="M4 7h16M10 11v6M14 11v6" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 7l1 13h10l1-13M9 7V4h6v3" />
              </svg>
            </button>
          </li>
        );
      })}
    </ul>
  );
}