import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { RecommendationSource, type RecommendedEvent } from '@tedi/shared';
import { recommendationsApi } from '../../api/recommendations';
import { qk } from '../../api/query-keys';
import { cn, formatDateTime, formatPrice } from '../../lib/format';
import { eventPhotoUrl } from '../../lib/media';
import { CodeChip } from '../ui/Badge';
import { Skeleton } from '../ui/Spinner';

// What the three tiers mean in the reader's terms
const SOURCE_LABEL: Record<RecommendationSource, { eyebrow: string; note: string }> = {
  [RecommendationSource.MODEL]: {
    eyebrow: 'Picked for you',
    note: 'Predicted from your bookings and the events you have viewed.',
  },
  [RecommendationSource.CONTENT]: {
    eyebrow: 'Because you looked',
    note: 'Based on the categories of events you have viewed so far.',
  },
  [RecommendationSource.POPULAR]: {
    eyebrow: 'Popular now',
    note: 'Book or browse a few events and these become personal to you.',
  },
};

export function RecommendedEvents({ limit = 8 }: { limit?: number }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const recommendations = useQuery({
    queryKey: qk.recommendations.forUser(limit),
    queryFn: () => recommendationsApi.forUser(limit),
    // Recommendations shift as the visitor books and browses, but not fast
    staleTime: 2 * 60 * 1000,
  });

  const syncArrows = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const { scrollLeft, scrollWidth, clientWidth } = track;
    setCanLeft(scrollLeft > 8);
    setCanRight(scrollLeft + clientWidth < scrollWidth - 8);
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
  }, [syncArrows, recommendations.data]);

  const scrollByPage = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.85, behavior: 'smooth' });
  };

  if (!recommendations.isPending && (recommendations.data?.items.length ?? 0) === 0) {
    return null;
  }
  if (recommendations.isError) return null;

  const source = recommendations.data?.source ?? RecommendationSource.POPULAR;
  const { eyebrow, note } = SOURCE_LABEL[source];

  return (
    <section className="mb-14">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">{eyebrow}</p>
          <h2 className="font-display text-2xl font-bold">Might be your kind of night</h2>
          <p className="mt-1 text-[13px] text-ink-500">
            {note}
            {recommendations.data?.modelVersion != null && (
              <span className="code ml-2 text-ink-300">
                model v{recommendations.data.modelVersion}
              </span>
            )}
          </p>
        </div>

        <div className="hidden gap-1.5 sm:flex">
          <RailArrow direction="left" disabled={!canLeft} onClick={() => scrollByPage(-1)} />
          <RailArrow direction="right" disabled={!canRight} onClick={() => scrollByPage(1)} />
        </div>
      </div>

      <div className="relative">
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {recommendations.isPending
            ? [0, 1, 2, 3].map((index) => (
                <div key={index} className="w-[260px] shrink-0 snap-start">
                  <Skeleton className="h-[188px] rounded-xl" />
                </div>
              ))
            : recommendations.data.items.map((item) => (
                <div key={item.eventId} className="w-[260px] shrink-0 snap-start">
                  <RecommendationCard item={item} showScore={source === RecommendationSource.MODEL} />
                </div>
              ))}
        </div>

        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-paper-100 to-transparent transition-opacity duration-300',
            canLeft ? 'opacity-100' : 'opacity-0',
          )}
          aria-hidden
        />
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-paper-100 to-transparent transition-opacity duration-300',
            canRight ? 'opacity-100' : 'opacity-0',
          )}
          aria-hidden
        />
      </div>
    </section>
  );
}

function RecommendationCard({
  item,
  showScore,
}: {
  item: RecommendedEvent;
  showScore: boolean;
}) {
  const cover = eventPhotoUrl(item.eventId, item.coverPhoto);

  return (
    <Link
      to="/events/$eventId"
      params={{ eventId: item.eventId }}
      className="group block h-full focus:outline-none"
    >
      <article className="flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-subtle ring-1 ring-ink-100/70 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:shadow-float group-focus-visible:ring-2 group-focus-visible:ring-brass-500">
        <div className="relative h-24 overflow-hidden">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="poster-fallback flex h-full w-full items-center justify-center">
              <span className="code text-brass-300/40">{item.eventType}</span>
            </div>
          )}

          {showScore && (
            <span className="absolute right-2 top-2 rounded-full bg-ink-950/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-brass-300 backdrop-blur-sm">
              {item.score.toFixed(1)}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-3.5">
          <h3 className="line-clamp-2 font-display text-[15px] font-semibold leading-snug text-ink-900">
            {item.title}
          </h3>
          <p className="mt-1 text-xs text-ink-500">
            {formatDateTime(item.startDateTime)} · {item.city}
          </p>

          <div className="mt-auto flex items-end justify-between gap-2 pt-3">
            <span className="text-[13px] font-semibold text-ink-900">
              {formatPrice(item.minPrice)}
            </span>
            <CodeChip>{item.code}</CodeChip>
          </div>

          <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-ink-400" title={item.reason}>
            {item.reason}
          </p>
        </div>
      </article>
    </Link>
  );
}

function RailArrow({
  direction,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { direction: 'left' | 'right' }) {
  return (
    <button
      type="button"
      aria-label={direction === 'left' ? 'Scroll left' : 'Scroll right'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-ink-600 shadow-subtle ring-1 ring-inset ring-ink-100 transition-all duration-200 hover:-translate-y-px hover:text-ink-900 hover:shadow-raised hover:ring-ink-200 disabled:pointer-events-none disabled:opacity-30"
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