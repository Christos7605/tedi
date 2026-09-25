import { useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EventStatus, type UpdateEventInput } from '@tedi/shared';
import { eventsApi } from '../../api/events';
import { qk } from '../../api/query-keys';
import { requireAuth } from '../../lib/guards';
import { ApiError } from '../../api/http';
import { cn, formatDateTime } from '../../lib/format';
import { EventForm, eventToForm, type EventFormValues } from '../../components/events/EventForm';
import { TicketTypeEditor } from '../../components/events/TicketTypeEditor';
import { PhotoManager } from '../../components/events/PhotoManager';
import { OrganizerBookings } from '../../components/events/OrganizerBookings';
import { Button } from '../../components/ui/Button';
import { Card, CardBody } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { CodeChip, EventStatusBadge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorState } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Spinner';

type Tab = 'details' | 'tickets' | 'photos' | 'bookings';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'details', label: 'Details' },
  { id: 'tickets', label: 'Ticket types' },
  { id: 'photos', label: 'Photos' },
  { id: 'bookings', label: 'Bookings' },
];

export const Route = createFileRoute('/my-events/$eventId')({
  beforeLoad: ({ context, location }) => requireAuth(context.auth, location.href),
  component: ManageEventPage,
});

function ManageEventPage() {
  const { eventId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<Tab>('details');
  const [dialog, setDialog] = useState<'publish' | 'cancel' | 'delete' | null>(null);

  const event = useQuery({
    queryKey: qk.events.detail(eventId),
    queryFn: () => eventsApi.detail(eventId),
  });

  const categories = useQuery({
    queryKey: qk.events.categories,
    queryFn: () => eventsApi.categories(),
    staleTime: 10 * 60 * 1000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.events.all });

  const update = useMutation({
    mutationFn: (values: EventFormValues) => {
      const payload: UpdateEventInput = {
        title: values.title,
        categoryIds: values.categoryIds,
        eventType: values.eventType,
        venue: values.venue,
        address: values.address,
        city: values.city,
        country: values.country,
        latitude: values.latitude ? Number(values.latitude) : null,
        longitude: values.longitude ? Number(values.longitude) : null,
        startDateTime: new Date(values.startDateTime).toISOString(),
        endDateTime: new Date(values.endDateTime).toISOString(),
        capacity: Number(values.capacity),
        description: values.description,
      };
      return eventsApi.update(eventId, payload);
    },
    onSuccess: () => void invalidate(),
  });

  const publish = useMutation({
    mutationFn: () => eventsApi.publish(eventId),
    onSuccess: () => {
      setDialog(null);
      void invalidate();
    },
  });

  const cancel = useMutation({
    mutationFn: (reason: string) => eventsApi.cancel(eventId, reason),
    onSuccess: () => {
      setDialog(null);
      void invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: () => eventsApi.remove(eventId),
    onSuccess: () => {
      setDialog(null);
      void invalidate();
      void navigate({ to: '/my-events' });
    },
  });

  if (event.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (event.isError) {
    return <ErrorState error={event.error} onRetry={() => void event.refetch()} />;
  }

  const data = event.data;

  const canPublish = data.status === EventStatus.DRAFT;
  const canCancel = data.status === EventStatus.PUBLISHED;
  const canDelete =
    data.bookingCount === 0 &&
    (data.status === EventStatus.DRAFT || data.status === EventStatus.PUBLISHED);
  const locked = data.status === EventStatus.CANCELLED || data.status === EventStatus.COMPLETED;

  const dialogError = (mutation: { isError: boolean; error: unknown }) =>
    mutation.isError
      ? mutation.error instanceof ApiError
        ? mutation.error.message
        : 'That action could not be completed.'
      : null;

  return (
    <div>
      <nav className="mb-5 flex items-center gap-2 text-[13px] text-ink-400">
        <Link to="/my-events" className="transition-colors hover:text-ink-700">
          My events
        </Link>
        <span aria-hidden>/</span>
        <span className="truncate text-ink-600">{data.title}</span>
      </nav>

      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <EventStatusBadge status={data.status} />
            <CodeChip>{data.code}</CodeChip>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight">{data.title}</h1>
          <p className="mt-1.5 text-sm text-ink-500">
            {formatDateTime(data.startDateTime)} · {data.venue}, {data.city} ·{' '}
            {data.reservedSeats}/{data.capacity} seats booked
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/events/$eventId" params={{ eventId }}>
            <Button variant="secondary" size="sm">
              View public page
            </Button>
          </Link>
          {canPublish && (
            <Button size="sm" onClick={() => setDialog('publish')}>
              Publish
            </Button>
          )}
          {canCancel && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDialog('cancel')}
              className="border border-red-500 text-red-700 ring-flag-600/30 hover:bg-flag-50 hover:text-flag-700 hover:ring-flag-600/50"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                aria-hidden
              >
                <path strokeLinecap="round" d="M12 8v5M12 16.5v.5" />
                <path
                  strokeLinejoin="round"
                  d="M10.3 3.9 2.4 17.6A1.9 1.9 0 0 0 4 20.5h16a1.9 1.9 0 0 0 1.6-2.9L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z"
                />
              </svg>
              Cancel event
            </Button>
          )}
          {canDelete && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDialog('delete')}
              className="text-flag-600 hover:bg-flag-50"
            >
              Delete
            </Button>
          )}
        </div>
      </div>

      {data.status === EventStatus.CANCELLED && (
        <div className="mb-6">
          <Alert tone="error" title="This event is cancelled">
            {data.cancellationReason}. Its bookings are kept for the record and everyone holding
            one has been notified.
          </Alert>
        </div>
      )}

      {data.status === EventStatus.DRAFT && (
        <div className="mb-6">
          <Alert tone="warning" title="Not published">
            Only you can see this event. Publish it to open bookings - you will still be able to
            edit the details afterwards.
          </Alert>
        </div>
      )}

      <div className="mb-6 border-b border-ink-100">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setTab(entry.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative shrink-0 px-4 py-2.5 text-sm font-medium transition-colors duration-200',
                  active ? 'text-ink-900' : 'text-ink-500 hover:text-ink-800',
                )}
              >
                {entry.label}
                {entry.id === 'bookings' && data.bookingCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-ink-100 px-1.5 py-0.5 text-[11px] tabular-nums text-ink-600">
                    {data.bookingCount}
                  </span>
                )}
                <span
                  className={cn(
                    'absolute inset-x-2 -bottom-px h-0.5 rounded-full transition-all duration-300',
                    active ? 'bg-brass-500 opacity-100' : 'opacity-0',
                  )}
                  aria-hidden
                />
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'details' && (
        <Card>
          <CardBody className="sm:px-8 sm:py-8">
            {locked ? (
              <Alert tone="info">
                A {data.status.toLowerCase()} event can no longer be edited. Its details are kept
                exactly as they were.
              </Alert>
            ) : (
              <>
                {update.isSuccess && !update.isPending && (
                  <div className="mb-5">
                    <Alert tone="success">Your changes were saved.</Alert>
                  </div>
                )}
                <EventForm
                  mode="edit"
                  categories={categories.data ?? []}
                  initial={eventToForm(data)}
                  submitting={update.isPending}
                  submitLabel="Save changes"
                  serverError={dialogError(update)}
                  onSubmit={(values) => update.mutate(values)}
                />
              </>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'tickets' && (
        <TicketTypeEditor eventId={eventId} capacity={data.capacity} readOnly={locked} />
      )}

      {tab === 'photos' && <PhotoManager eventId={eventId} />}

      {tab === 'bookings' && <OrganizerBookings eventId={eventId} />}

      <ConfirmDialog
        open={dialog === 'publish'}
        onClose={() => setDialog(null)}
        onConfirm={() => publish.mutate()}
        busy={publish.isPending}
        error={dialogError(publish)}
        title="Publish this event?"
        description="It becomes visible to everyone and bookings open immediately. You can still edit the details, but publishing cannot be undone - a published event can only be cancelled."
        confirmLabel="Publish"
      />

      <ConfirmDialog
        open={dialog === 'cancel'}
        onClose={() => setDialog(null)}
        onConfirm={(reason) => cancel.mutate(reason ?? '')}
        busy={cancel.isPending}
        error={dialogError(cancel)}
        title="Cancel this event?"
        description={
          <>
            No further bookings will be accepted. Existing bookings are kept and marked cancelled,
            and everyone holding one receives your reason as a message.
            {data.bookingCount > 0 && (
              <> <strong>{data.bookingCount} booking(s)</strong> will be affected.</>
            )}
          </>
        }
        confirmLabel="Cancel event"
        tone="danger"
        reasonLabel="Reason for cancellation"
        reasonPlaceholder="The performer is unwell and the date cannot be moved."
      />

      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        onConfirm={() => remove.mutate()}
        busy={remove.isPending}
        error={dialogError(remove)}
        title="Delete this event?"
        description="The event and its ticket types are removed permanently. This is only possible because nobody has booked yet."
        confirmLabel="Delete permanently"
        tone="danger"
      />
    </div>
  );
}