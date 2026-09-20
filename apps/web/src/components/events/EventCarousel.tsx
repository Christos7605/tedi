import { useCallback, useEffect, useRef, useState } from 'react';
import type { EventSummary } from '@tedi/shared';
import { cn } from '../../lib/format';
import { EventCard, EventCardSkeleton } from './EventCard';

export function EventCarousel({
  events,
  loading = false,
}: {
  events: EventSummary[];
  loading?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncArrows = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const { scrollLeft, scrollWidth, clientWidth } = track;
    setCanScrollLeft(scrollLeft > 8);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 8);
  }, []);

  useEffect(() => {
    syncArrows();
    const track = trackRef.current;
    if (!track) return;

    track.addEventListener('scroll', syncArrows, { passive: true });
    const observer = new ResizeObserver(syncArrows);
    observer.observe(track);

    return () => {
      track.removeEventListener('scroll', syncArrows);
      observer.disconnect();
    };
  }, [syncArrows, events.length]);

  const scrollByPage = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * (track.clientWidth * 0.85), behavior: 'smooth' });
  };

  if (!loading && events.length === 0) return null;

  return (
    <div className="relative">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Selling fast</p>
          <h2 className="font-display text-xl font-bold">Seats still available</h2>
        </div>

        <div className="hidden gap-1.5 sm:flex">
          <ArrowButton
            direction="left"
            disabled={!canScrollLeft}
            onClick={() => scrollByPage(-1)}
          />
          <ArrowButton
            direction="right"
            disabled={!canScrollRight}
            onClick={() => scrollByPage(1)}
          />
        </div>
      </div>

      <div className="relative">
        <div
          ref={trackRef}
          className={cn(
            'flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2',
            '[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          )}
        >
          {loading
            ? [0, 1, 2, 3].map((index) => (
                <div key={index} className="w-[276px] shrink-0 snap-start">
                  <EventCardSkeleton />
                </div>
              ))
            : events.map((event) => (
                <div key={event.id} className="w-[276px] shrink-0 snap-start">
                  <EventCard event={event} />
                </div>
              ))}
        </div>

        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-paper-100 to-transparent transition-opacity duration-300',
            canScrollLeft ? 'opacity-100' : 'opacity-0',
          )}
          aria-hidden
        />
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-paper-100 to-transparent transition-opacity duration-300',
            canScrollRight ? 'opacity-100' : 'opacity-0',
          )}
          aria-hidden
        />
      </div>
    </div>
  );
}

function ArrowButton({
  direction,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { direction: 'left' | 'right' }) {
  return (
    <button
      type="button"
      aria-label={direction === 'left' ? 'Scroll left' : 'Scroll right'}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-ink-600',
        'shadow-subtle ring-1 ring-inset ring-ink-100 transition-all duration-200',
        'hover:-translate-y-px hover:text-ink-900 hover:shadow-raised hover:ring-ink-200',
        'disabled:pointer-events-none disabled:opacity-30',
      )}
      {...props}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d={direction === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'}
        />
      </svg>
    </button>
  );
}