import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { EventStatus } from '@tedi/shared';
import { eventsApi } from '../../api/events';
import { qk } from '../../api/query-keys';
import { formatDateTime } from '../../lib/format';
import { BookingPanel } from '../../components/events/BookingPanel';
import { EventMap, EventMapPlaceholder } from '../../components/events/EventMap';
import { PhotoGallery } from '../../components/events/PhotoGallery';
import { Badge, CodeChip, EventStatusBadge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { ErrorState } from '../../components/ui/States';
import { Skeleton } from '../../components/ui/Spinner';

export const Route = createFileRoute('/events/$eventId')({ component: EventDetailPage });

function EventDetailPage() {
  const { eventId } = Route.useParams();

  const event = useQuery({
    queryKey: qk.events.detail(eventId),
    queryFn: () => eventsApi.detail(eventId),
    staleTime: 0,
  });

  if (event.isPending) return <DetailSkeleton />;
  if (event.isError) return <ErrorState error={event.error} onRetry={() => void event.refetch()} />;

  const data = event.data;
  const starts = new Date(data.startDateTime);
  const ends = new Date(data.endDateTime);
  // We only show the date once when an event begins and ends on the same day
  const sameDay = starts.toDateString() === ends.toDateString();

  return (
    <div>
      <nav className="mb-5 flex items-center gap-2 text-[13px] text-ink-400">
        <Link to="/events" className="transition-colors hover:text-ink-700">
          Browse
        </Link>
        <span aria-hidden>/</span>
        <span className="truncate text-ink-600">{data.title}</span>
      </nav>

      <PhotoGallery eventId={data.id} photos={data.photos} title={data.title} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <EventStatusBadge status={data.status} />
            {data.categories.map((category) => (
              <Badge key={category.id}>{category.name}</Badge>
            ))}
            <CodeChip>{data.code}</CodeChip>
          </div>

          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            {data.title}
          </h1>

          <p className="mt-2 text-sm text-ink-500">
            {data.eventType} · organized by {data.organizer.firstName} {data.organizer.lastName}
          </p>

          {data.status === EventStatus.CANCELLED && (
            <div className="mt-6">
              <Alert tone="error" title="This event has been cancelled">
                {data.cancellationReason ??
                  'The organizer called it off. Existing bookings have been marked cancelled.'}
              </Alert>
            </div>
          )}

          <dl className="mt-7 grid gap-5 sm:grid-cols-2">
            <Fact label="Starts">{formatDateTime(data.startDateTime)}</Fact>
            <Fact label="Ends">
              {sameDay
                ? ends.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
                : formatDateTime(data.endDateTime)}
            </Fact>
            <Fact label="Venue">{data.venue}</Fact>
            <Fact label="Address">
              {data.address}, {data.city}, {data.country}
            </Fact>
          </dl>

          <div className="rule-fade my-8" />

          <section>
            <h2 className="mb-3 font-display text-lg font-bold">About this event</h2>
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-600">
              {data.description}
            </p>
          </section>

          <div className="rule-fade my-8" />

          <section>
            <h2 className="mb-1 font-display text-lg font-bold">Where</h2>
            <p className="mb-4 text-sm text-ink-500">
              {data.venue} — {data.address}, {data.city}
            </p>
            {data.latitude !== null && data.longitude !== null ? (
              <EventMap
                latitude={data.latitude}
                longitude={data.longitude}
                venue={data.venue}
                address={data.address}
                city={data.city}
              />
            ) : (
              <EventMapPlaceholder address={data.address} city={data.city} />
            )}
          </section>
        </div>

        <aside>
          <BookingPanel event={data} />
        </aside>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="code mb-1 text-ink-400">{label}</dt>
      <dd className="text-[15px] font-medium text-ink-800">{children}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div>
      <Skeleton className="mb-5 h-4 w-40" />
      <Skeleton className="aspect-[21/9] w-full rounded-xl" />
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-52" />
          <div className="grid gap-5 pt-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
          <Skeleton className="h-40 w-full" />
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </div>
  );
}