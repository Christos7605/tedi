import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { BookingStatus, type BookingSummary } from '@tedi/shared';
import { bookingsApi } from '../api/bookings';
import { qk } from '../api/query-keys';
import { requireAuth } from '../lib/guards';
import { cn, formatDateTime, formatPrice } from '../lib/format';
import { BookingStatusBadge, CodeChip } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { TicketSeam } from '../components/ui/Card';
import { EmptyState, ErrorState, PageHeader } from '../components/ui/States';
import { Skeleton } from '../components/ui/Spinner';

export const Route = createFileRoute('/bookings')({
  validateSearch: z.object({
    page: z.number().int().min(1).catch(1),
    limit: z.number().int().min(5).max(50).catch(10),
  }),
  beforeLoad: ({ context, location }) => requireAuth(context.auth, location.href),
  component: BookingsPage,
});

function BookingsPage() {
  const params = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const bookings = useQuery({
    queryKey: qk.bookings.mine(params),
    queryFn: () => bookingsApi.mine(params),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      <PageHeader
        eyebrow="Hold"
        title="My tickets"
        description="Every booking you have made, newest first. Bookings cannot be undone."
      />

      {bookings.isError ? (
        <ErrorState error={bookings.error} onRetry={() => void bookings.refetch()} />
      ) : bookings.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : bookings.data.items.length === 0 ? (
        <EmptyState
          title="No tickets yet"
          description="Once you book an event, the ticket appears here with its reference code."
          action={
            <Link to="/events">
              <Button>Browse events</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div
            className={cn(
              'stagger grid gap-4 transition-opacity duration-200 sm:grid-cols-2',
              bookings.isFetching ? 'opacity-60' : 'opacity-100',
            )}
          >
            {bookings.data.items.map((booking) => (
              <TicketStub key={booking.id} booking={booking} />
            ))}
          </div>

          <Pagination
            page={bookings.data.page}
            totalPages={bookings.data.totalPages}
            total={bookings.data.total}
            limit={bookings.data.limit}
            onPageChange={(page) => {
              void navigate({ search: (previous) => ({ ...previous, page }) });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </div>
  );
}

function TicketStub({ booking }: { booking: BookingSummary }) {
  const cancelled = booking.status === BookingStatus.CANCELLED;
  const starts = new Date(booking.eventStartDateTime);
  const day = starts.toLocaleDateString('en-GB', { day: '2-digit' });
  const month = starts.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase();
  const time = starts.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <Link
      to="/events/$eventId"
      params={{ eventId: booking.eventId }}
      className="group block focus:outline-none"
    >
      <article
        className={cn(
          'ticket relative h-full overflow-hidden',
          'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          cancelled
            ? 'opacity-75 saturate-[0.35] group-hover:opacity-95 group-hover:saturate-100'
            : 'group-hover:-translate-y-1 group-hover:shadow-float',
          'group-focus-visible:ring-2 group-focus-visible:ring-brass-500',
        )}
      >
        <span
          className={cn(
            'absolute inset-y-0 left-0 w-1.5',
            cancelled ? 'bg-flag-600' : 'bg-brass-500',
          )}
          aria-hidden
        />

        <div className="py-5 pl-6 pr-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <CodeChip>{booking.code}</CodeChip>
            <BookingStatusBadge status={booking.status} />
          </div>

          <div className="flex items-start gap-4">
            <div
              className={cn(
                'shrink-0 rounded-lg px-2.5 py-1.5 text-center ring-1 ring-inset',
                cancelled ? 'bg-paper-100 ring-ink-100' : 'bg-brass-50 ring-brass-200',
              )}
            >
              <span className="block font-display text-lg font-bold leading-none text-ink-900">
                {day}
              </span>
              <span
                className={cn(
                  'code mt-0.5 block text-[10px] leading-none',
                  cancelled ? 'text-ink-400' : 'text-brass-600',
                )}
              >
                {month}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <h2
                className={cn(
                  'font-display text-[17px] font-semibold leading-snug',
                  cancelled && 'text-ink-500 line-through decoration-flag-600/50 decoration-2',
                )}
              >
                {booking.eventTitle}
              </h2>
              <p className="mt-1 text-[13px] text-ink-500">
                {starts.toLocaleDateString('en-GB', { weekday: 'short' })} · {time} · booked {formatDateTime(booking.bookedAt)}
              </p>
            </div>
          </div>
        </div>

        <TicketSeam />

        <div className="grid grid-cols-3 gap-3 py-4 pl-6 pr-5">
          <Stat label="Ticket">{booking.ticketTypeName}</Stat>
          <Stat label="Qty">
            <span className="tabular-nums">{booking.numberOfTickets}</span>
          </Stat>
          <Stat label="Total">
            <span
              className={cn(
                'font-semibold tabular-nums',
                cancelled ? 'text-ink-400 line-through' : 'text-ink-900',
              )}
            >
              {formatPrice(booking.totalCost)}
            </span>
          </Stat>
        </div>

        <span
          className="pointer-events-none absolute bottom-4 right-5 flex items-center gap-1 text-[12px] font-medium text-brass-600 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 -translate-x-1"
          aria-hidden
        >
          View event
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" />
          </svg>
        </span>
      </article>
    </Link>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="code mb-1 text-[10px] text-ink-400">{label}</p>
      <p className="truncate text-[13px] text-ink-700">{children}</p>
    </div>
  );
}