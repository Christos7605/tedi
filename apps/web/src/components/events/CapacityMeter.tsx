import { cn } from '../../lib/format';

export function CapacityMeter({
  allocated,
  capacity,
  sold = 0,
}: {
  allocated: number;
  capacity: number;
  // Seats that are already booked and cannot be allocated again
  sold?: number;
}) {
  const over = allocated > capacity;
  const remaining = capacity - allocated;
  const ratio = capacity > 0 ? Math.min(1, allocated / capacity) : 0;
  const soldRatio = capacity > 0 ? Math.min(1, sold / capacity) : 0;

  return (
    <div
      className={cn(
        'rounded-lg px-4 py-3.5 ring-1 ring-inset transition-colors duration-300',
        over ? 'bg-flag-50 ring-flag-600/30' : 'bg-paper-100 ring-ink-100',
      )}
    >
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink-700">Seats allocated</span>
        <span className={cn('code', over ? 'text-flag-700' : 'text-ink-500')}>
          {allocated} / {capacity}
        </span>
      </div>

      <div className="relative h-2 overflow-hidden rounded-full bg-ink-100">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            over ? 'bg-flag-600' : ratio > 0.85 ? 'bg-brass-500' : 'bg-verd-600',
          )}
          style={{ width: `${Math.max(ratio * 100, allocated > 0 ? 3 : 0)}%` }}
        />
        {sold > 0 && (
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-ink-900/35"
            style={{ width: `${soldRatio * 100}%` }}
            title={`${sold} already booked`}
          />
        )}
      </div>

      <p className={cn('mt-2 text-xs', over ? 'font-medium text-flag-700' : 'text-ink-500')}>
        {over
          ? `Over capacity by ${allocated - capacity}. Reduce a ticket quantity or raise the capacity.`
          : remaining === 0
            ? 'Every seat is allocated to a ticket type.'
            : `${remaining} seat${remaining === 1 ? '' : 's'} not yet allocated.`}
        {sold > 0 && ` ${sold} already booked.`}
      </p>
    </div>
  );
}