import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { bookingsApi } from '../../api/bookings';
import { qk } from '../../api/query-keys';
import { formatDateTime, formatPrice } from '../../lib/format';
import { BookingStatusBadge, CodeChip } from '../ui/Badge';
import { Pagination } from '../ui/Pagination';
import { EmptyState, ErrorState } from '../ui/States';
import { Skeleton } from '../ui/Spinner';

export function OrganizerBookings({ eventId }: { eventId: string }) {
  const [page, setPage] = useState(1);
  const limit = 10;

  const bookings = useQuery({
    queryKey: qk.bookings.forEvent(eventId, { page, limit }),
    queryFn: () => bookingsApi.forEvent(eventId, { page, limit }),
    placeholderData: keepPreviousData,
  });

  if (bookings.isPending) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-14" />
        ))}
      </div>
    );
  }

  if (bookings.isError) {
    return <ErrorState error={bookings.error} onRetry={() => void bookings.refetch()} />;
  }

  if (bookings.data.items.length === 0) {
    return (
      <EmptyState
        title="No bookings yet"
        description="Once someone books, their details appear here so you can contact them."
      />
    );
  }

  const revenue = bookings.data.items.reduce((total, booking) => total + booking.totalCost, 0);
  const tickets = bookings.data.items.reduce(
    (total, booking) => total + booking.numberOfTickets,
    0,
  );

  return (
    <div>
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Summary label="Bookings" value={String(bookings.data.total)} />
        <Summary label="Tickets (page)" value={String(tickets)} />
        <Summary label="Value (page)" value={formatPrice(revenue)} />
      </div>

      <div className="overflow-hidden rounded-xl bg-white shadow-subtle ring-1 ring-ink-100/70">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink-100 bg-paper-100">
                <Th>Reference</Th>
                <Th>Attendee</Th>
                <Th>Ticket</Th>
                <Th className="text-right">Qty</Th>
                <Th className="text-right">Total</Th>
                <Th>Booked</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {bookings.data.items.map((booking) => (
                <tr
                  key={booking.id}
                  className="border-b border-ink-100/70 last:border-0 transition-colors hover:bg-paper-50"
                >
                  <Td>
                    <CodeChip>{booking.code}</CodeChip>
                  </Td>
                  <Td>
                    <span className="block font-medium text-ink-900">
                      {booking.attendee.firstName} {booking.attendee.lastName}
                    </span>
                    <span className="block text-xs text-ink-400">{booking.attendee.email}</span>
                  </Td>
                  <Td>{booking.ticketTypeName}</Td>
                  <Td className="text-right tabular-nums">{booking.numberOfTickets}</Td>
                  <Td className="text-right font-medium tabular-nums">
                    {formatPrice(booking.totalCost)}
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-ink-500">
                    {formatDateTime(booking.bookedAt)}
                  </Td>
                  <Td>
                    <BookingStatusBadge status={booking.status} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        page={bookings.data.page}
        totalPages={bookings.data.totalPages}
        total={bookings.data.total}
        limit={bookings.data.limit}
        onPageChange={setPage}
      />
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-paper-100 px-4 py-3 ring-1 ring-inset ring-ink-100">
      <p className="code mb-1 text-[10px] text-ink-400">{label}</p>
      <p className="font-display text-lg font-bold">{value}</p>
    </div>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-500 ${className}`}>
      {children}
    </th>
  );
}

function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle text-ink-700 ${className}`}>{children}</td>;
}