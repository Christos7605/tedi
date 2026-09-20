import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { EventStatus, type BookingSummary, type EventDetail } from '@tedi/shared';
import { bookingsApi } from '../../api/bookings';
import { qk } from '../../api/query-keys';
import { useAuth } from '../../lib/auth-context';
import { cn, formatPrice } from '../../lib/format';
import { ApiError } from '../../api/http';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { CodeChip } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { TicketSeam } from '../ui/Card';

// We cap a single booking at 10 tickets, as well as in the api
const MAX_PER_BOOKING = 10;

export function BookingPanel({ event }: { event: EventDetail }) {
  const { isAuthenticated, user } = useAuth();
  const queryClient = useQueryClient();

  const [ticketTypeId, setTicketTypeId] = useState<string | null>(
    event.ticketTypes.find((type) => type.available > 0)?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [receipt, setReceipt] = useState<BookingSummary | null>(null);

  const selected = event.ticketTypes.find((type) => type.id === ticketTypeId) ?? null;
  const isOrganizer = user?.id === event.organizer.id;
  const maxQuantity = Math.min(MAX_PER_BOOKING, selected?.available ?? 0, event.availableSeats);

  const booking = useMutation({
    mutationFn: () =>
      bookingsApi.create(event.id, { ticketTypeId: ticketTypeId!, numberOfTickets: quantity }),
    onSuccess: (created) => {
      setConfirming(false);
      setReceipt(created);
      void queryClient.invalidateQueries({ queryKey: qk.events.all });
      void queryClient.invalidateQueries({ queryKey: qk.bookings.all });
    },
  });

  // Cases when booking is impossible
  if (event.status === EventStatus.CANCELLED) {
    return (
      <Panel>
        <Alert tone="error" title="This event was cancelled">
          {event.cancellationReason ?? 'The organizer called it off.'}
        </Alert>
      </Panel>
    );
  }

  if (event.status === EventStatus.COMPLETED) {
    return (
      <Panel>
        <Alert tone="info" title="This event has finished">
          Bookings are closed.
        </Alert>
      </Panel>
    );
  }

  if (event.status === EventStatus.DRAFT) {
    return (
      <Panel>
        <Alert tone="warning" title="Not published yet">
          Only you can see this draft. Publish it to open bookings.
        </Alert>
      </Panel>
    );
  }

  if (isOrganizer) {
    return (
      <Panel>
        <Alert tone="info" title="You are the organizer">
          Organizers cannot book their own event. Review bookings from My events.
        </Alert>
      </Panel>
    );
  }

  // State when the booking was made
  if (receipt) {
    return (
      <Panel>
        <div className="text-center">
          <span
            className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-verd-100 text-verd-700"
            aria-hidden
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <p className="eyebrow mb-1.5">Confirmed</p>
          <h3 className="font-display text-lg font-bold">Your tickets are held</h3>
        </div>

        <div className="my-5">
          <TicketSeam />
        </div>

        <dl className="space-y-2.5 text-sm">
          <Row label="Reference">
            <CodeChip>{receipt.code}</CodeChip>
          </Row>
          <Row label="Ticket">{receipt.ticketTypeName}</Row>
          <Row label="Quantity">{receipt.numberOfTickets}</Row>
          <Row label="Total">
            <span className="font-semibold">{formatPrice(receipt.totalCost)}</span>
          </Row>
        </dl>

        <Link to="/bookings" className="mt-5 block">
          <Button variant="secondary" fullWidth>
            View my tickets
          </Button>
        </Link>
      </Panel>
    );
  }

  // Guest display
  if (!isAuthenticated) {
    return (
      <Panel>
        <PriceSummary event={event} />
        <div className="mt-5 space-y-3">
          <Link to="/login" search={{ redirect: `/events/${event.id}` }} className="block">
            <Button size="lg" fullWidth>
              Sign in to book
            </Button>
          </Link>
          <p className="text-center text-xs text-ink-400">
            Browsing is open to everyone. Booking needs an approved account.
          </p>
        </div>
      </Panel>
    );
  }

  const soldOut = event.availableSeats <= 0 || maxQuantity <= 0;

  // Booking form
  return (
    <>
      <Panel>
        <PriceSummary event={event} />

        <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="Ticket type">
          {event.ticketTypes.map((type) => {
            const unavailable = type.available <= 0;
            const active = type.id === ticketTypeId;

            return (
              <button
                key={type.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={unavailable}
                onClick={() => {
                  setTicketTypeId(type.id);
                  setQuantity(1);
                }}
                className={cn(
                  'w-full rounded-lg px-4 py-3 text-left ring-1 ring-inset transition-all duration-200',
                  unavailable
                    ? 'cursor-not-allowed bg-paper-100 text-ink-300 ring-ink-100'
                    : active
                      ? 'bg-brass-50 text-ink-900 ring-2 ring-brass-500'
                      : 'bg-white text-ink-700 ring-ink-100 hover:ring-ink-300',
                )}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">{type.name}</span>
                  <span className="text-sm font-semibold">{formatPrice(type.price)}</span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-3">
                  <span className="code text-[10px] text-ink-400">{type.code}</span>
                  <span className="text-xs text-ink-400">
                    {unavailable ? 'Sold out' : `${type.available} left`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {!soldOut && selected && (
          <div className="mt-5">
            <span className="mb-1.5 block text-[13px] font-medium text-ink-700">Quantity</span>
            <div className="flex items-center gap-3">
              <Stepper
                value={quantity}
                min={1}
                max={maxQuantity}
                onChange={setQuantity}
              />
              <span className="text-sm text-ink-500">
                ×&nbsp;{formatPrice(selected.price)} ={' '}
                <span className="font-semibold text-ink-900">
                  {formatPrice(selected.price * quantity)}
                </span>
              </span>
            </div>
            {maxQuantity < MAX_PER_BOOKING && (
              <p className="mt-1.5 text-xs text-ink-400">
                Up to {maxQuantity} on this ticket type.
              </p>
            )}
          </div>
        )}

        {booking.isError && (
          <div className="mt-4">
            <Alert tone="error">
              {booking.error instanceof ApiError
                ? booking.error.message
                : 'The booking could not be completed.'}
            </Alert>
          </div>
        )}

        <div className="mt-5">
          <Button
            size="lg"
            fullWidth
            disabled={soldOut || !selected}
            onClick={() => setConfirming(true)}
          >
            {soldOut ? 'Sold out' : 'Book tickets'}
          </Button>
          <p className="mt-2.5 text-center text-xs text-ink-400">
            You will be asked to confirm. Bookings cannot be undone.
          </p>
        </div>
      </Panel>

      <Modal
        open={confirming}
        busy={booking.isPending}
        onClose={() => setConfirming(false)}
        title="Confirm your booking"
        description="Once submitted, a booking cannot be cancelled or changed."
        footer={
          <div className="flex gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              disabled={booking.isPending}
              onClick={() => setConfirming(false)}
            >
              Go back
            </Button>
            <Button fullWidth loading={booking.isPending} onClick={() => booking.mutate()}>
              {booking.isPending ? 'Booking' : 'Confirm booking'}
            </Button>
          </div>
        }
      >
        {selected && (
          <dl className="space-y-2.5 rounded-lg bg-paper-100 px-4 py-3.5 text-sm">
            <Row label="Event">
              <span className="text-right font-medium">{event.title}</span>
            </Row>
            <Row label="Ticket">{selected.name}</Row>
            <Row label="Quantity">{quantity}</Row>
            <div className="border-t border-ink-100 pt-2.5">
              <Row label="Total">
                <span className="text-base font-semibold">
                  {formatPrice(selected.price * quantity)}
                </span>
              </Row>
            </div>
          </dl>
        )}
      </Modal>
    </>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-raised ring-1 ring-ink-100/70 lg:sticky lg:top-24">
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-ink-500">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}

function PriceSummary({ event }: { event: EventDetail }) {
  const cheapest = event.minPrice;
  const remaining = event.availableSeats;
  const ratio = event.capacity > 0 ? event.reservedSeats / event.capacity : 0;

  return (
    <div>
      <p className="eyebrow mb-1.5">From</p>
      <p className="font-display text-3xl font-bold leading-none">{formatPrice(cheapest)}</p>

      <div className="mt-4">
        <div className="mb-1.5 flex items-baseline justify-between text-xs">
          <span className="text-ink-500">
            {remaining > 0 ? `${remaining} of ${event.capacity} seats left` : 'Sold out'}
          </span>
          <span className="code text-ink-300">{Math.round(ratio * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-ink-100">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
              ratio >= 0.9 ? 'bg-flag-600' : ratio >= 0.6 ? 'bg-brass-500' : 'bg-verd-600',
            )}
            style={{ width: `${Math.min(100, Math.max(2, ratio * 100))}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function Stepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-lg bg-white ring-1 ring-inset ring-ink-100">
      <StepButton disabled={value <= min} onClick={() => onChange(value - 1)} label="Fewer tickets">
        −
      </StepButton>
      <span
        className="w-10 text-center font-display text-base font-semibold tabular-nums"
        aria-live="polite"
      >
        {value}
      </span>
      <StepButton disabled={value >= max} onClick={() => onChange(value + 1)} label="More tickets">
        +
      </StepButton>
    </div>
  );
}

function StepButton({
  label,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex h-10 w-10 items-center justify-center text-lg text-ink-600 transition-colors hover:text-ink-900 disabled:pointer-events-none disabled:opacity-30"
      {...props}
    >
      {children}
    </button>
  );
}