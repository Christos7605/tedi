import { cn } from '../../lib/format';

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav
      className="mt-9 flex flex-col items-center justify-between gap-4 border-t border-ink-100 pt-6 sm:flex-row"
      aria-label="Pagination"
    >
      <p className="text-[13px] text-ink-500">
        Showing <span className="font-medium text-ink-800">{first}</span>–
        <span className="font-medium text-ink-800">{last}</span> of{' '}
        <span className="font-medium text-ink-800">{total}</span>
      </p>

      <div className="flex items-center gap-1">
        <PageButton
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          ‹
        </PageButton>

        {buildPageWindow(page, totalPages).map((entry, index) =>
          entry === 'gap' ? (
            <span key={`gap-${index}`} className="px-1.5 text-ink-300" aria-hidden>
              …
            </span>
          ) : (
            <PageButton
              key={entry}
              active={entry === page}
              onClick={() => onPageChange(entry)}
              aria-label={`Page ${entry}`}
              aria-current={entry === page ? 'page' : undefined}
            >
              {entry}
            </PageButton>
          ),
        )}

        <PageButton
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          ›
        </PageButton>
      </div>
    </nav>
  );
}

function PageButton({
  active = false,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-[13px] font-medium',
        'transition-all duration-200',
        active
          ? 'bg-ink-900 text-paper-50 shadow-subtle'
          : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
        'disabled:pointer-events-none disabled:opacity-35',
        className,
      )}
      {...props}
    />
  );
}

function buildPageWindow(page: number, totalPages: number): Array<number | 'gap'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, totalPages, page, page - 1, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((value) => pages.add(value));
  if (page >= totalPages - 2)
    [totalPages - 3, totalPages - 2, totalPages - 1].forEach((value) => pages.add(value));

  const sorted = [...pages].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);

  const result: Array<number | 'gap'> = [];
  let previous = 0;
  for (const value of sorted) {
    if (previous && value - previous > 1) result.push('gap');
    result.push(value);
    previous = value;
  }
  return result;
}