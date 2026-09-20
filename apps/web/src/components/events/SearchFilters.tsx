import { useEffect, useState } from 'react';
import type { CategoryView } from '@tedi/shared';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { cn } from '../../lib/format';
import { Input } from '../ui/Input';
import type { EventSearchParams } from '../../routes/events/-search-params';

export function SearchFilters({
  params,
  categories,
  onChange,
}: {
  params: EventSearchParams;
  categories: CategoryView[];
  onChange: (patch: Partial<EventSearchParams>, options?: { replace?: boolean }) => void;
}) {
  const [panelOpen, setPanelOpen] = useState(false);

  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <FreeTextSearch params={params} onChange={onChange} />
        </div>

        <div className="flex gap-2">
          <SortSelect params={params} onChange={onChange} />
          <button
            type="button"
            onClick={() => setPanelOpen((open) => !open)}
            aria-expanded={panelOpen}
            className={cn(
              'inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium',
              'shadow-subtle ring-1 ring-inset transition-all duration-200',
              panelOpen
                ? 'bg-ink-900 text-paper-50 ring-ink-900'
                : 'bg-white text-ink-700 ring-ink-100 hover:ring-ink-300',
            )}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            Filters
          </button>
        </div>
      </div>

      <CategoryChips params={params} categories={categories} onChange={onChange} />

      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          panelOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="overflow-hidden">
          <div className="rounded-xl bg-white p-5 shadow-subtle ring-1 ring-ink-100/70">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                label="Earliest date"
                type="date"
                value={params.dateFrom ?? ''}
                onChange={(event) =>
                  onChange({ dateFrom: event.target.value || undefined, page: 1 })
                }
              />
              <Input
                label="Latest date"
                type="date"
                value={params.dateTo ?? ''}
                min={params.dateFrom}
                onChange={(event) => onChange({ dateTo: event.target.value || undefined, page: 1 })}
              />
              <NumberFilter
                label="Lowest price"
                value={params.minPrice}
                placeholder="0"
                onCommit={(value) => onChange({ minPrice: value, page: 1 })}
              />
              <NumberFilter
                label="Highest price"
                value={params.maxPrice}
                placeholder="Any"
                onCommit={(value) => onChange({ maxPrice: value, page: 1 })}
              />
              <TextFilter
                label="City"
                value={params.city}
                placeholder="Athens"
                onCommit={(value) => onChange({ city: value, page: 1 })}
              />
              <div className="flex items-end gap-4 sm:col-span-2 lg:col-span-3">
                <Toggle
                  label="Only events with seats left"
                  checked={params.availableOnly ?? false}
                  onChange={(checked) => onChange({ availableOnly: checked || undefined, page: 1 })}
                />
                <Toggle
                  label="Include past events"
                  checked={params.includePast ?? false}
                  onChange={(checked) => onChange({ includePast: checked || undefined, page: 1 })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Free text search
function FreeTextSearch({
  params,
  onChange,
}: {
  params: EventSearchParams;
  onChange: (patch: Partial<EventSearchParams>, options?: { replace?: boolean }) => void;
}) {
  const [text, setText] = useState(params.q ?? '');
  const debounced = useDebouncedValue(text, 350);

  useEffect(() => {
    const current = params.q ?? '';
    if (debounced === current) return;
    onChange({ q: debounced || undefined, page: 1 }, { replace: true });
  }, [debounced]);

  useEffect(() => {
    const current = params.q ?? '';
    setText((existing) => (existing === current ? existing : current));
  }, [params.q]);

  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-300">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
        </svg>
      </span>
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search events by title, description or venue"
        aria-label="Search events"
        className="h-11 w-full rounded-lg border-0 bg-white pl-10 pr-3.5 text-[15px] text-ink-900 shadow-subtle ring-1 ring-inset ring-ink-100 transition-shadow placeholder:text-ink-300 hover:ring-ink-200 focus:ring-2 focus:ring-inset focus:ring-brass-500"
      />
    </div>
  );
}

// Category chips
function CategoryChips({
  params,
  categories,
  onChange,
}: {
  params: EventSearchParams;
  categories: CategoryView[];
  onChange: (patch: Partial<EventSearchParams>) => void;
}) {
  if (categories.length === 0) return null;
  const selected = params.category ?? [];

  const toggle = (slug: string) => {
    const next = selected.includes(slug)
      ? selected.filter((entry) => entry !== slug)
      : [...selected, slug];
    onChange({ category: next.length ? next : undefined, page: 1 });
  };

  return (
    <div
      className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="group"
      aria-label="Filter by category"
    >
      <Chip active={selected.length === 0} onClick={() => onChange({ category: undefined, page: 1 })}>
        All
      </Chip>
      {categories.map((category) => (
        <Chip
          key={category.id}
          active={selected.includes(category.slug)}
          onClick={() => toggle(category.slug)}
        >
          {category.name}
        </Chip>
      ))}
    </div>
  );
}

function Chip({
  active,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium',
        'ring-1 ring-inset transition-all duration-200',
        active
          ? 'bg-ink-900 text-paper-50 ring-ink-900 shadow-subtle'
          : 'bg-white text-ink-600 ring-ink-100 hover:text-ink-900 hover:ring-ink-300',
      )}
      {...props}
    >
      {children}
    </button>
  );
}

// Small controls
function SortSelect({
  params,
  onChange,
}: {
  params: EventSearchParams;
  onChange: (patch: Partial<EventSearchParams>) => void;
}) {
  return (
    <select
      aria-label="Sort results"
      value={params.sort ?? (params.q ? 'relevance' : 'date_asc')}
      onChange={(event) =>
        onChange({ sort: event.target.value as EventSearchParams['sort'], page: 1 })
      }
      className="h-11 w-44 cursor-pointer rounded-lg border-0 bg-white px-3.5 text-sm text-ink-700 shadow-subtle ring-1 ring-inset ring-ink-100 transition-shadow hover:ring-ink-300 focus:ring-2 focus:ring-inset focus:ring-brass-500"
    >
      {params.q && <option value="relevance">Best match</option>}
      <option value="date_asc">Date, soonest</option>
      <option value="date_desc">Date, latest</option>
      <option value="price_asc">Price, lowest</option>
      <option value="price_desc">Price, highest</option>
      <option value="title_asc">Title, A-Z</option>
    </select>
  );
}

function NumberFilter({
  label,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  value: number | undefined;
  placeholder?: string;
  onCommit: (value: number | undefined) => void;
}) {
  const [text, setText] = useState(value === undefined ? '' : String(value));

  useEffect(() => {
    setText(value === undefined ? '' : String(value));
  }, [value]);

  const commit = () => {
    const trimmed = text.trim();
    if (trimmed === '') return onCommit(undefined);
    const parsed = Number(trimmed);
    onCommit(Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined);
  };

  return (
    <Input
      label={label}
      type="number"
      min={0}
      step="0.01"
      inputMode="decimal"
      placeholder={placeholder}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
        }
      }}
    />
  );
}

function TextFilter({
  label,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  value: string | undefined;
  placeholder?: string;
  onCommit: (value: string | undefined) => void;
}) {
  const [text, setText] = useState(value ?? '');

  useEffect(() => {
    setText(value ?? '');
  }, [value]);

  const commit = () => onCommit(text.trim() || undefined);

  return (
    <Input
      label={label}
      placeholder={placeholder}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
        }
      }}
    />
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 pb-2.5 text-[13px] text-ink-700">
      <span className="relative inline-flex">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span className="h-5 w-9 rounded-full bg-ink-200 transition-colors duration-200 peer-checked:bg-brass-500 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brass-500" />
        <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-subtle transition-transform duration-200 peer-checked:translate-x-4" />
      </span>
      {label}
    </label>
  );
}