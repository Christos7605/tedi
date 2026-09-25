import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateEventInput } from '@tedi/shared';
import { eventsApi } from '../../api/events';
import { qk } from '../../api/query-keys';
import { requireAuth } from '../../lib/guards';
import { ApiError } from '../../api/http';
import {
  EventForm,
  emptyEventForm,
  type EventFormValues,
} from '../../components/events/EventForm';
import { Card, CardBody } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { PageHeader } from '../../components/ui/States';

export const Route = createFileRoute('/my-events/new')({
  beforeLoad: ({ context, location }) => requireAuth(context.auth, location.href),
  component: NewEventPage,
});

function NewEventPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const categories = useQuery({
    queryKey: qk.events.categories,
    queryFn: () => eventsApi.categories(),
    staleTime: 10 * 60 * 1000,
  });

  const create = useMutation({
    mutationFn: (values: EventFormValues) => {
      const payload: CreateEventInput = {
        title: values.title,
        categoryIds: values.categoryIds,
        eventType: values.eventType,
        venue: values.venue,
        address: values.address,
        city: values.city,
        country: values.country,
        latitude: values.latitude ? Number(values.latitude) : undefined,
        longitude: values.longitude ? Number(values.longitude) : undefined,
        startDateTime: new Date(values.startDateTime).toISOString(),
        endDateTime: new Date(values.endDateTime).toISOString(),
        capacity: Number(values.capacity),
        description: values.description,
        ticketTypes: values.ticketTypes.map((row) => ({
          name: row.name,
          price: Number(row.price),
          quantity: Number(row.quantity),
        })),
      };
      return eventsApi.create(payload);
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: qk.events.all });
      void navigate({ to: '/my-events/$eventId', params: { eventId: created.id } });
    },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Organise"
        title="Create an event"
        description="It is saved as a draft. Nothing is visible to anyone else until you publish it."
      />

      <div className="mb-6">
        <Alert tone="info" title="Ticket types are yours to define">
          Name them however you like - General Admission, Early Bird, Student, VIP. Their combined
          quantity may not exceed the event's capacity.
        </Alert>
      </div>

      <Card>
        <CardBody className="sm:px-8 sm:py-8">
          <EventForm
            mode="create"
            categories={categories.data ?? []}
            initial={emptyEventForm()}
            submitting={create.isPending}
            submitLabel="Create draft"
            serverError={
              create.isError
                ? create.error instanceof ApiError
                  ? create.error.message
                  : 'The event could not be created.'
                : null
            }
            onSubmit={(values) => create.mutate(values)}
            onCancel={() => void navigate({ to: '/my-events' })}
          />
        </CardBody>
      </Card>
    </div>
  );
}