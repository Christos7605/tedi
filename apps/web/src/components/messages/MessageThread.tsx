import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageKind, type MessageView } from '@tedi/shared';
import { messagesApi } from '../../api/messages';
import { qk } from '../../api/query-keys';
import { ApiError } from '../../api/http';
import { cn, formatDateTime } from '../../lib/format';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/Input';
import { Alert } from '../ui/Alert';
import { Badge } from '../ui/Badge';
import { Skeleton } from '../ui/Spinner';

// Oldest conversation first, with a reply box
export function MessageThread({
  messageId,
  currentUserId,
  onClose,
}: {
  messageId: string;
  currentUserId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');

  const thread = useQuery({
    queryKey: qk.messages.thread(messageId),
    queryFn: () => messagesApi.thread(messageId),
  });

  const reply = useMutation({
    mutationFn: () => messagesApi.reply(messageId, body.trim()),
    onSuccess: () => {
      setBody('');
      void queryClient.invalidateQueries({ queryKey: qk.messages.all });
    },
  });

  if (thread.isPending) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (thread.isError) {
    return (
      <div className="p-6">
        <Alert tone="error">This conversation could not be loaded.</Alert>
      </div>
    );
  }

  const messages = thread.data;
  const first = messages[0];
  if (!first) {
    return (
      <div className="p-6">
        <Alert tone="info">This conversation is no longer available.</Alert>
      </div>
    );
  }

  const broadcast = first.kind === MessageKind.EVENT_CANCELLATION;

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-ink-100 px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold leading-snug">{first.subject}</h2>
            {first.eventId && first.eventTitle && (
              <Link
                to="/events/$eventId"
                params={{ eventId: first.eventId }}
                className="mt-1 inline-block truncate text-[13px] text-brass-600 underline-offset-4 hover:underline"
              >
                {first.eventTitle}
              </Link>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {broadcast && <Badge tone="danger">Cancellation</Badge>}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close conversation"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-400 transition-colors hover:bg-ink-50 hover:text-ink-700 lg:hidden"
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {messages.map((message) => (
          <Bubble key={message.id} message={message} mine={message.sender.id === currentUserId} />
        ))}
      </div>

      <div className="border-t border-ink-100 bg-paper-50 px-6 py-4">
        {broadcast && messages.length === 1 ? (
          <p className="mb-3 text-xs text-ink-400">
            This was sent automatically when the event was cancelled. You can still reply to the
            organizer.
          </p>
        ) : null}

        <Textarea
          label=""
          aria-label="Reply"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="Write a reply…"
          className="bg-white"
        />

        {reply.isError && (
          <div className="mt-2">
            <Alert tone="error">
              {reply.error instanceof ApiError ? reply.error.message : 'The reply was not sent.'}
            </Alert>
          </div>
        )}

        <div className="mt-3 flex justify-end">
          <Button
            loading={reply.isPending}
            disabled={body.trim().length === 0}
            onClick={() => reply.mutate()}
          >
            Send reply
          </Button>
        </div>
      </div>
    </div>
  );
}

function Bubble({ message, mine }: { message: MessageView; mine: boolean }) {
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[85%]', mine && 'items-end')}>
        <div
          className={cn(
            'mb-1 flex items-baseline gap-2 text-[11px]',
            mine ? 'justify-end text-ink-400' : 'text-ink-400',
          )}
        >
          <span className="font-medium text-ink-600">
            {mine ? 'You' : `${message.sender.firstName} ${message.sender.lastName}`}
          </span>
          <span>{formatDateTime(message.createdAt)}</span>
        </div>

        <div
          className={cn(
            'whitespace-pre-line rounded-2xl px-4 py-3 text-[14px] leading-relaxed',
            mine
              ? 'rounded-br-sm bg-ink-900 text-paper-50'
              : 'rounded-bl-sm bg-white text-ink-800 ring-1 ring-ink-100',
          )}
        >
          {message.body}
        </div>
      </div>
    </div>
  );
}