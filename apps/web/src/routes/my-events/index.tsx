import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { EventStatus, type EventSummary } from '@tedi/shared';
import { eventsApi } from '../../api/events';
import { qk } from '../../api/query-keys';
import { requireAuth } from '../../lib/guards';
import { cn, formatDateTime, formatPriceRange } from '../../lib/format';
import { eventPhotoUrl } from '../../lib/media';
import { Button } from '../../components/ui/Button';
import { CodeChip, EventStatusBadge } from '../../components/ui/Badge';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, PageHeader } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Spinner';

const TABS = [
  { label: 'All', value: undefined },
  { label: 'Drafts', value: EventStatus.DRAFT },
  { label: 'On sale', value: EventStatus.PUBLISHED },
  { label: 'Finished', value: EventStatus.COMPLETED },
  { label: 'Cancelled', value: EventStatus.CANCELLED },
] as const;

export const Route = createFileRoute('/my-events/')({
  validateSearch: z.object({
    status: z.nativeEnum(EventStatus).optional().catch(undefined),
    page: z.number().int().min(1).catch(1),
  }),
  beforeLoad: ({ context, location }) => requireAuth(context.auth, location.href),
  component: MyEventsPage,
});

function MyEventsPage() {
  const { status, page } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const limit = 12;

  const events = useQuery({
    queryKey: qk.events.mine({ status, page, limit }),
    queryFn: () => eventsApi.mine({ status, page, limit }),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      <PageHeader
        eyebrow="Organise"
        title="My events"
        description="Create events, set ticket types, and review who has booked."
        actions={
          <Link to="/my-events/new">
            <Button>New event</Button>
          </Link>
        }
      />

      <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => void navigate({ search: { status: tab.value, page: 1 } })}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium ring-1 ring-inset transition-all duration-200',
                active
                  ? 'bg-ink-900 text-paper-50 shadow-subtle ring-ink-900'
                  : 'bg-white text-ink-600 ring-ink-100 hover:text-ink-900 hover:ring-ink-300',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {events.isError ? (
        <ErrorState error={events.error} onRetry={() => void events.refetch()} />
      ) : events.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : events.data.items.length === 0 ? (
        <EmptyState
          title={status ? 'Nothing in this list' : 'You have not created an event yet'}
          description={
            status
              ? 'Try another tab, or create a new event.'
              : 'Set the details, add at least one ticket type, then publish when you are ready.'
          }
          action={
            <Link to="/my-events/new">
              <Button>Create your first event</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div
            className={cn(
              'stagger grid gap-4 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-3',
              events.isFetching ? 'opacity-60' : 'opacity-100',
            )}
          >
            {events.data.items.map((event) => (
              <ManageCard key={event.id} event={event} />
            ))}
          </div>

          <Pagination
            page={events.data.page}
            totalPages={events.data.totalPages}
            total={events.data.total}
            limit={events.data.limit}
            onPageChange={(next) => void navigate({ search: (p) => ({ ...p, page: next }) })}
          />
        </>
      )}
    </div>
  );
}

function ManageCard({ event }: { event: EventSummary }) {
  const cover = eventPhotoUrl(event.id, event.coverPhoto);
  const sold = event.reservedSeats;
  const ratio = event.capacity > 0 ? sold / event.capacity : 0;

  return (
    <Link
      to="/my-events/$eventId"
      params={{ eventId: event.id }}
      className="group block focus:outline-none"
    >
      <article className="h-full overflow-hidden rounded-xl bg-white shadow-subtle ring-1 ring-ink-100/70 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 group-hover:shadow-float group-focus-visible:ring-2 group-focus-visible:ring-brass-500">
        <div className="flex gap-3.5 p-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg">
            {cover ? (
              <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <div className="poster-fallback h-full w-full" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex items-center gap-2">
              <EventStatusBadge status={event.status} />
              <CodeChip>{event.code}</CodeChip>
            </div>
            <h2 className="truncate font-display text-[15px] font-semibold text-ink-900">
              {event.title}
            </h2>
            <p className="mt-0.5 truncate text-xs text-ink-500">
              {formatDateTime(event.startDateTime)}
            </p>
          </div>
        </div>

        <div className="border-t border-ink-100/70 px-4 py-3">
          <div className="mb-1.5 flex items-baseline justify-between text-xs">
            <span className="text-ink-500">
              {sold} / {event.capacity} seats booked
            </span>
            <span className="font-medium text-ink-700">
              {formatPriceRange(event.minPrice, event.maxPrice)}
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-ink-100">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                ratio >= 0.9 ? 'bg-flag-600' : ratio > 0 ? 'bg-brass-500' : 'bg-ink-200',
              )}
              style={{ width: `${Math.max(ratio * 100, sold > 0 ? 3 : 0)}%` }}
            />
          </div>
        </div>
      </article>
    </Link>
  );
}