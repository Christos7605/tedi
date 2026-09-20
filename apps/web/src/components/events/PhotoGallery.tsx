import { useCallback, useEffect, useState } from 'react';
import { cn } from '../../lib/format';
import { eventPhotoUrl } from '../../lib/media';

export function PhotoGallery({
  eventId,
  photos,
  title,
}: {
  eventId: string;
  photos: string[];
  title: string;
}) {
  const [index, setIndex] = useState(0);

  const go = useCallback(
    (next: number) => {
      if (photos.length === 0) return;
      setIndex(((next % photos.length) + photos.length) % photos.length);
    },
    [photos.length],
  );

  useEffect(() => {
    if (photos.length < 2) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') go(index - 1);
      if (event.key === 'ArrowRight') go(index + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [index, go, photos.length]);

  if (photos.length === 0) {
    return (
      <div className="poster-fallback flex aspect-[21/9] w-full items-center justify-center rounded-xl">
        <span className="px-8 text-center font-display text-3xl font-bold uppercase tracking-[0.16em] text-brass-300/25">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div>
      <div className="group relative overflow-hidden rounded-xl bg-ink-900 ring-1 ring-ink-100">
        <div className="aspect-[21/9] w-full">
          {photos.map((filename, position) => (
            <img
              key={filename}
              src={eventPhotoUrl(eventId, filename) ?? ''}
              alt={`${title} — photo ${position + 1} of ${photos.length}`}
              className={cn(
                'absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                position === index ? 'opacity-100' : 'opacity-0',
              )}
              loading={position === 0 ? 'eager' : 'lazy'}
              aria-hidden={position !== index}
            />
          ))}
        </div>

        {photos.length > 1 && (
          <>
            <GalleryArrow side="left" onClick={() => go(index - 1)} />
            <GalleryArrow side="right" onClick={() => go(index + 1)} />

            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-ink-950/45 px-2.5 py-1.5 backdrop-blur-sm">
              {photos.map((filename, position) => (
                <button
                  key={filename}
                  type="button"
                  onClick={() => go(position)}
                  aria-label={`Show photo ${position + 1}`}
                  aria-current={position === index}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-300',
                    position === index ? 'w-5 bg-brass-400' : 'w-1.5 bg-white/50 hover:bg-white/80',
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {photos.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {photos.map((filename, position) => (
            <button
              key={filename}
              type="button"
              onClick={() => go(position)}
              aria-label={`Show photo ${position + 1}`}
              className={cn(
                'h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-1 transition-all duration-200',
                position === index
                  ? 'ring-2 ring-brass-500'
                  : 'opacity-60 ring-ink-100 hover:opacity-100',
              )}
            >
              <img
                src={eventPhotoUrl(eventId, filename) ?? ''}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function GalleryArrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous photo' : 'Next photo'}
      className={cn(
        'absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full',
        'bg-white/90 text-ink-800 shadow-raised backdrop-blur-sm transition-all duration-200',
        'opacity-0 focus-visible:opacity-100 group-hover:opacity-100',
        'hover:bg-white hover:shadow-float',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d={side === 'left' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'}
        />
      </svg>
    </button>
  );
}