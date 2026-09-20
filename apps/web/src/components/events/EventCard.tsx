import { Link } from '@tanstack/react-router';
import { EventStatus, type EventSummary } from '@tedi/shared';
import { cn, formatPriceRange } from '../../lib/format';
import { eventPhotoUrl } from '../../lib/media';
import { Badge } from '../ui/Badge';

export function EventCard({ event }: { event: EventSummary }) {
  const start = new Date(event.startDateTime);
  const day = start.toLocaleDateString('en-GB', { day: '2-digit' });
  const month = start.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase();
  const time = start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  const cover = eventPhotoUrl(event.id, event.coverPhoto);
  const soldOut = event.availableSeats <= 0;
  const scarce = !soldOut && event.availableSeats <= Math.max(5, event.capacity * 0.1);

  return (
    <Link
      to="/events/$eventId"
      params={{ eventId: event.id }}
      className="group block focus:outline-none"
    >
      <article
        className={cn(
          'relative h-full overflow-hidden rounded-xl bg-white ring-1 ring-ink-100/70',
          'shadow-subtle transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          'group-hover:-translate-y-1 group-hover:shadow-float group-hover:ring-ink-200',
          'group-focus-visible:ring-2 group-focus-visible:ring-brass-500',
        )}
      >
        <div className="relative aspect-[16/10] overflow-hidden">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
            />
          ) : (
            <div className="poster-fallback h-full w-full transition-transform duration-500 group-hover:scale-[1.04]">
              <span className="flex h-full items-center justify-center px-6 pb-6">
                <span className="text-center font-display text-2xl font-bold uppercase leading-none tracking-[0.14em] text-brass-300/25">
                  {event.eventType}
                </span>
              </span>
            </div>
          )}

          <div
            className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink-950/45 to-transparent"
            aria-hidden
          />

          <div className="absolute left-3 top-3 overflow-hidden rounded-lg bg-white/95 shadow-raised backdrop-blur-sm">
            <div className="px-2.5 py-1.5 text-center">
              <span className="block font-display text-lg font-bold leading-none text-ink-900">
                {day}
              </span>
              <span className="code mt-0.5 block text-[10px] leading-none text-brass-600">
                {month}
              </span>
            </div>
          </div>

          {(soldOut || scarce || event.status === EventStatus.CANCELLED) && (
            <div className="absolute right-3 top-3">
              {event.status === EventStatus.CANCELLED ? (
                <Badge tone="danger">Cancelled</Badge>
              ) : soldOut ? (
                <Badge tone="danger">Sold out</Badge>
              ) : (
                <Badge tone="brass">{event.availableSeats} left</Badge>
              )}
            </div>
          )}

          <p className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-ink-950/80 to-transparent px-3.5 pb-2.5 pt-6 text-[13px] font-medium text-white">
            {event.venue}
          </p>
        </div>

        <div className="p-4">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {event.categories.slice(0, 2).map((category) => (
              <span
                key={category.id}
                className="rounded-full bg-ink-50 px-2 py-0.5 text-[11px] font-medium text-ink-500"
              >
                {category.name}
              </span>
            ))}
            {event.categories.length > 2 && (
              <span className="text-[11px] text-ink-400">+{event.categories.length - 2}</span>
            )}
          </div>

          <h3 className="font-display text-[17px] font-semibold leading-snug text-ink-900">
            <span className="bg-gradient-to-r from-brass-500 to-brass-500 bg-[length:0%_2px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-300 ease-out group-hover:bg-[length:100%_2px]">
              {event.title}
            </span>
          </h3>

          <p className="mt-1.5 text-[13px] text-ink-500">
            {time} · {event.city}
          </p>

          <div className="mt-3.5 flex items-end justify-between border-t border-ink-100/70 pt-3">
            <span className="text-[15px] font-semibold text-ink-900">
              {formatPriceRange(event.minPrice, event.maxPrice)}
            </span>
            <span className="code text-ink-300">{event.code}</span>
          </div>
        </div>
      </article>
    </Link>
  );
}

// Prototype of the event card
export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl bg-white ring-1 ring-ink-100/70">
      <div className="skeleton aspect-[16/10] rounded-none" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton h-4 w-3/4" />
        <div className="skeleton h-3 w-1/2" />
        <div className="skeleton mt-3 h-4 w-24" />
      </div>
    </div>
  );
}