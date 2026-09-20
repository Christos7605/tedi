import type { CategoryView } from '@tedi/shared';
import { formatDate, formatPrice } from '../../lib/format';
import type { EventSearchParams } from '../../routes/events/-search-params';

interface Pill {
  key: string;
  label: string;
  clear: Partial<EventSearchParams>;
}

export function FilterPills({
  params,
  categories,
  onChange,
  onClearAll,
}: {
  params: EventSearchParams;
  categories: CategoryView[];
  onChange: (patch: Partial<EventSearchParams>) => void;
  onClearAll: () => void;
}) {
  const pills: Pill[] = [];

  if (params.q) {
    pills.push({ key: 'q', label: `“${params.q}”`, clear: { q: undefined } });
  }

  for (const slug of params.category ?? []) {
    const category = categories.find((entry) => entry.slug === slug);
    pills.push({
      key: `category-${slug}`,
      label: category?.name ?? slug,
      clear: { category: (params.category ?? []).filter((entry) => entry !== slug) },
    });
  }

  if (params.dateFrom) {
    pills.push({
      key: 'dateFrom',
      label: `From ${formatDate(params.dateFrom)}`,
      clear: { dateFrom: undefined },
    });
  }
  if (params.dateTo) {
    pills.push({
      key: 'dateTo',
      label: `Until ${formatDate(params.dateTo)}`,
      clear: { dateTo: undefined },
    });
  }

  if (params.minPrice !== undefined) {
    pills.push({
      key: 'minPrice',
      label: `From ${formatPrice(params.minPrice)}`,
      clear: { minPrice: undefined },
    });
  }
  if (params.maxPrice !== undefined) {
    pills.push({
      key: 'maxPrice',
      label: `Up to ${formatPrice(params.maxPrice)}`,
      clear: { maxPrice: undefined },
    });
  }

  if (params.city) {
    pills.push({ key: 'city', label: `In ${params.city}`, clear: { city: undefined } });
  }
  if (params.availableOnly) {
    pills.push({
      key: 'availableOnly',
      label: 'Seats available',
      clear: { availableOnly: undefined },
    });
  }
  if (params.includePast) {
    pills.push({
      key: 'includePast',
      label: 'Including past events',
      clear: { includePast: undefined },
    });
  }

  if (pills.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <span className="code text-ink-400">Filters</span>

      {pills.map((pill) => (
        <button
          key={pill.key}
          type="button"
          onClick={() => onChange({ ...pill.clear, page: 1 })}
          className="group inline-flex items-center gap-1.5 rounded-full bg-white py-1 pl-3 pr-2 text-[13px] font-medium text-ink-700 shadow-subtle ring-1 ring-inset ring-ink-100 transition-all duration-200 hover:text-ink-900 hover:ring-ink-300"
        >
          {pill.label}
          <span
            className="flex h-4 w-4 items-center justify-center rounded-full bg-ink-100 text-[10px] leading-none text-ink-500 transition-colors group-hover:bg-flag-100 group-hover:text-flag-700"
            aria-hidden
          >
            ✕
          </span>
          <span className="sr-only">Remove filter</span>
        </button>
      ))}

      <button
        type="button"
        onClick={onClearAll}
        className="ml-1 text-[13px] font-medium text-brass-600 underline-offset-4 transition-colors hover:text-brass-700 hover:underline"
      >
        Clear all
      </button>
    </div>
  );
}