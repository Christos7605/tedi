import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ContactOption } from '@tedi/shared';
import { messagesApi } from '../../api/messages';
import { qk } from '../../api/query-keys';
import { ApiError } from '../../api/http';
import { cn } from '../../lib/format';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Textarea } from '../ui/Input';
import { Alert } from '../ui/Alert';
import { Badge } from '../ui/Badge';
import { Spinner } from '../ui/Spinner';

export function ComposeDialog({
  open,
  onClose,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  onSent: (messageId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ContactOption | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const contacts = useQuery({
    queryKey: qk.messages.contacts,
    queryFn: () => messagesApi.contacts(),
    enabled: open,
  });

  // One contact per (person, event), since the same organizer may run several events,
  // and a conversation is always about one of them
  const grouped = useMemo(() => {
    const map = new Map<string, ContactOption[]>();
    for (const contact of contacts.data ?? []) {
      const list = map.get(contact.eventTitle) ?? [];
      list.push(contact);
      map.set(contact.eventTitle, list);
    }
    return [...map.entries()];
  }, [contacts.data]);

  const send = useMutation({
    mutationFn: () =>
      messagesApi.send({
        recipientId: selected!.id,
        eventId: selected!.eventId,
        subject: subject.trim(),
        body: body.trim(),
      }),
    onSuccess: (message) => {
      void queryClient.invalidateQueries({ queryKey: qk.messages.all });
      reset();
      onSent(message.id);
    },
  });

  const reset = () => {
    setSelected(null);
    setSubject('');
    setBody('');
    send.reset();
  };

  const close = () => {
    reset();
    onClose();
  };

  const valid = selected !== null && subject.trim().length > 0 && body.trim().length > 0;

  return (
    <Modal
      open={open}
      busy={send.isPending}
      onClose={close}
      title="New message"
      description="You can write to the organizer of an event you booked, or to someone who booked one of yours."
      footer={
        <div className="flex gap-2.5">
          <Button variant="secondary" fullWidth disabled={send.isPending} onClick={close}>
            Cancel
          </Button>
          <Button
            fullWidth
            loading={send.isPending}
            disabled={!valid}
            onClick={() => send.mutate()}
          >
            Send
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-ink-700">
            To<span className="ml-0.5 text-brass-600">*</span>
          </span>

          {contacts.isPending ? (
            <div className="flex items-center gap-2 py-3 text-sm text-ink-400">
              <Spinner size="sm" /> Loading contacts
            </div>
          ) : grouped.length === 0 ? (
            <Alert tone="info">
              Nobody yet. Book an event to reach its organizer, or wait for someone to book one of
              yours.
            </Alert>
          ) : (
            <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
              {grouped.map(([eventTitle, people]) => (
                <div key={eventTitle}>
                  <p className="mb-1.5 truncate text-xs font-medium text-ink-400">{eventTitle}</p>
                  <div className="space-y-1.5">
                    {people.map((contact) => {
                      const active =
                        selected?.id === contact.id && selected?.eventId === contact.eventId;
                      return (
                        <button
                          key={`${contact.eventId}-${contact.id}`}
                          type="button"
                          onClick={() => setSelected(contact)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left',
                            'ring-1 ring-inset transition-all duration-200',
                            active
                              ? 'bg-brass-50 ring-2 ring-brass-500'
                              : 'bg-white ring-ink-100 hover:ring-ink-300',
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-ink-900">
                              {contact.firstName} {contact.lastName}
                            </span>
                            <span className="code block text-[10px] text-ink-400">
                              {contact.username}
                            </span>
                          </span>
                          <Badge tone={contact.relation === 'ORGANIZER' ? 'warning' : 'neutral'}>
                            {contact.relation === 'ORGANIZER' ? 'Organizer' : 'Attendee'}
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <Input
          label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          placeholder="Question about wheelchair access"
          maxLength={200}
          required
        />

        <Textarea
          label="Message"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={5}
          maxLength={5000}
          placeholder="Write your message…"
          required
        />

        {send.isError && (
          <Alert tone="error">
            {send.error instanceof ApiError ? send.error.message : 'The message was not sent.'}
          </Alert>
        )}
      </div>
    </Modal>
  );
}