import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { eventsApi } from '../../api/events';
import { qk } from '../../api/query-keys';
import { EventCard, EventCardSkeleton } from '../../components/events/EventCard';
import { EventCarousel } from '../../components/events/EventCarousel';
import { SearchFilters } from '../../components/events/SearchFilters';
import { FilterPills } from '../../components/events/FilterPills';
import { Pagination } from '../../components/ui/Pagination';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, PageHeader } from '../../components/ui/States';
import {
  DEFAULT_SEARCH,
  eventSearchSchema,
  hasActiveFilters,
  toApiQuery,
  type EventSearchParams,
} from './-search-params';

export const Route = createFileRoute('/events/')({
  validateSearch: eventSearchSchema,
  component: BrowsePage,
});

function BrowsePage() {
  const params = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const applyFilters = (patch: Partial<EventSearchParams>, options?: { replace?: boolean }) => {
    void navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: options?.replace ?? false,
    });
  };

  const clearFilters = () => {
    void navigate({ search: { ...DEFAULT_SEARCH, limit: params.limit } });
  };

  const categories = useQuery({
    queryKey: qk.events.categories,
    queryFn: () => eventsApi.categories(),
    staleTime: 10 * 60 * 1000,
  });

  const apiQuery = toApiQuery(params);
  const results = useQuery({
    queryKey: qk.events.search(apiQuery),
    queryFn: () => eventsApi.search(apiQuery),
    placeholderData: keepPreviousData,
  });

  const filtered = hasActiveFilters(params);

  const featured = useQuery({
    queryKey: qk.events.search({ limit: 8, availableOnly: true, sort: 'date_asc' }),
    queryFn: () => eventsApi.search({ limit: 8, availableOnly: true, sort: 'date_asc' }),
    enabled: !filtered && params.page === 1,
    staleTime: 5 * 60 * 1000,
  });

  const showCarousel = !filtered && params.page === 1;

  return (
    <div>
      <PageHeader
        eyebrow="Find"
        title="Browse events"
        description="Search by category, title, description, date, price or place."
      />

      {showCarousel && (
        <>
          <div className="mb-10">
            <EventCarousel events={featured.data?.items ?? []} loading={featured.isPending} />
          </div>
          <div className="rule-fade mb-10" />
        </>
      )}

      <SearchFilters
        params={params}
        categories={categories.data ?? []}
        onChange={applyFilters}
      />

      <FilterPills
        params={params}
        categories={categories.data ?? []}
        onChange={applyFilters}
        onClearAll={clearFilters}
      />

      {results.isError ? (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      ) : results.isPending ? (
        <ResultsGrid>
          {Array.from({ length: 6 }, (_, index) => (
            <EventCardSkeleton key={index} />
          ))}
        </ResultsGrid>
      ) : results.data.items.length === 0 ? (
        <EmptyState
          title={filtered ? 'Nothing matches those filters' : 'No events on sale yet'}
          description={
            filtered
              ? 'Try a wider date range, a higher price, or fewer categories.'
              : 'Once an organizer publishes an event, it appears here.'
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear all filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="mb-4 flex items-baseline justify-between">
            <p className="text-[13px] text-ink-500">
              <span className="font-medium text-ink-800">{results.data.total}</span>{' '}
              {results.data.total === 1 ? 'event' : 'events'}
              {params.q && (
                <>
                  {' '}
                  for <span className="font-medium text-ink-800">“{params.q}”</span>
                </>
              )}
            </p>
            {results.isFetching && <span className="code text-ink-300">Updating</span>}
          </div>

          <ResultsGrid dimmed={results.isFetching}>
            {results.data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </ResultsGrid>

          <Pagination
            page={results.data.page}
            totalPages={results.data.totalPages}
            total={results.data.total}
            limit={results.data.limit}
            onPageChange={(page) => {
              applyFilters({ page });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </div>
  );
}

function ResultsGrid({
  children,
  dimmed = false,
}: {
  children: React.ReactNode;
  dimmed?: boolean;
}) {
  return (
    <div
      className={
        'stagger grid gap-5 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-3 ' +
        (dimmed ? 'opacity-60' : 'opacity-100')
      }
    >
      {children}
    </div>
  );
}