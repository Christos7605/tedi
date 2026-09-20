import { useMemo, useState, type FormEvent } from 'react';
import type { CategoryView, EventDetail } from '@tedi/shared';
import { CreateEventSchema } from '@tedi/shared';
import { useFieldErrors } from '../../lib/use-field-errors';
import { cn } from '../../lib/format';
import { Button } from '../ui/Button';
import { FieldGroup, Input, Textarea } from '../ui/Input';
import { Alert } from '../ui/Alert';
import { CapacityMeter } from './CapacityMeter';

export interface DraftTicketType {
  key: string;
  name: string;
  price: string;
  quantity: string;
}

export interface EventFormValues {
  title: string;
  categoryIds: string[];
  eventType: string;
  venue: string;
  address: string;
  city: string;
  country: string;
  latitude: string;
  longitude: string;
  startDateTime: string;
  endDateTime: string;
  capacity: string;
  description: string;
  ticketTypes: DraftTicketType[];
}

const EVENT_TYPES = [
  'Concert',
  'Seminar',
  'Theatre',
  'Conference',
  'Workshop',
  'Festival',
  'Exhibition',
  'Screening',
  'Other',
];

function newTicketRow(): DraftTicketType {
  return { key: crypto.randomUUID(), name: '', price: '', quantity: '' };
}

export function emptyEventForm(): EventFormValues {
  return {
    title: '',
    categoryIds: [],
    eventType: '',
    venue: '',
    address: '',
    city: '',
    country: 'Greece',
    latitude: '',
    longitude: '',
    startDateTime: '',
    endDateTime: '',
    capacity: '',
    description: '',
    ticketTypes: [newTicketRow()],
  };
}

// Function to convert utc to local time
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function eventToForm(event: EventDetail): EventFormValues {
  return {
    title: event.title,
    categoryIds: event.categories.map((category) => category.id),
    eventType: event.eventType,
    venue: event.venue,
    address: event.address,
    city: event.city,
    country: event.country,
    latitude: event.latitude === null ? '' : String(event.latitude),
    longitude: event.longitude === null ? '' : String(event.longitude),
    startDateTime: toLocalInput(event.startDateTime),
    endDateTime: toLocalInput(event.endDateTime),
    capacity: String(event.capacity),
    description: event.description,
    ticketTypes: [],
  };
}

// Same form serves both creation and update of an event
export function EventForm({
  mode,
  categories,
  initial,
  submitting,
  submitLabel,
  serverError,
  onSubmit,
  onCancel,
}: {
  mode: 'create' | 'edit';
  categories: CategoryView[];
  initial: EventFormValues;
  submitting: boolean;
  submitLabel: string;
  serverError?: string | null;
  onSubmit: (values: EventFormValues) => void;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<EventFormValues>(initial);
  const { fieldErrors, formError, setFormError, clearField, validate } =
    useFieldErrors<Record<string, unknown>>();

  const isCreate = mode === 'create';

  const allocated = useMemo(
    () =>
      values.ticketTypes.reduce((total, row) => total + (Number(row.quantity) || 0), 0),
    [values.ticketTypes],
  );
  const capacity = Number(values.capacity) || 0;

  const update =
    (field: keyof EventFormValues) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      clearField(field as string);
      setFormError(null);
    };

  const toggleCategory = (categoryId: string) => {
    setValues((current) => ({
      ...current,
      categoryIds: current.categoryIds.includes(categoryId)
        ? current.categoryIds.filter((id) => id !== categoryId)
        : [...current.categoryIds, categoryId],
    }));
    clearField('categoryIds');
  };

  const updateTicket = (key: string, patch: Partial<DraftTicketType>) => {
    setValues((current) => ({
      ...current,
      ticketTypes: current.ticketTypes.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
    clearField('ticketTypes');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const hasLat = values.latitude.trim() !== '';
    const hasLng = values.longitude.trim() !== '';
    if (hasLat !== hasLng) {
      setFormError('Provide both latitude and longitude, or leave both blank.');
      return;
    }

    const candidate = {
      title: values.title,
      categoryIds: values.categoryIds,
      eventType: values.eventType,
      venue: values.venue,
      address: values.address,
      city: values.city,
      country: values.country,
      latitude: hasLat ? Number(values.latitude) : undefined,
      longitude: hasLng ? Number(values.longitude) : undefined,
      startDateTime: values.startDateTime ? new Date(values.startDateTime).toISOString() : '',
      endDateTime: values.endDateTime ? new Date(values.endDateTime).toISOString() : '',
      capacity: Number(values.capacity),
      description: values.description,
      ticketTypes: isCreate
        ? values.ticketTypes.map((row) => ({
            name: row.name,
            price: Number(row.price),
            quantity: Number(row.quantity),
          }))
        : [{ name: 'placeholder', price: 0, quantity: 1 }],
    };

    if (!validate(CreateEventSchema as never, candidate)) return;
    onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      {(formError || serverError) && <Alert tone="error">{formError ?? serverError}</Alert>}

      <FieldGroup title="The event" description="What it is and how it is described.">
        <Input
          label="Title"
          value={values.title}
          onChange={update('title')}
          error={fieldErrors.title}
          className="sm:col-span-2"
          placeholder="An evening of contemporary music"
          required
        />
        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-[13px] font-medium text-ink-700">
            Categories<span className="ml-0.5 text-brass-600">*</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => {
              const active = values.categoryIds.includes(category.id);
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(category.id)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-[13px] font-medium ring-1 ring-inset transition-all duration-200',
                    active
                      ? 'bg-ink-900 text-paper-50 shadow-subtle ring-ink-900'
                      : 'bg-white text-ink-600 ring-ink-100 hover:text-ink-900 hover:ring-ink-300',
                  )}
                >
                  {category.name}
                </button>
              );
            })}
          </div>
          {fieldErrors.categoryIds && (
            <p className="mt-1.5 text-xs font-medium text-flag-600" role="alert">
              {fieldErrors.categoryIds}
            </p>
          )}
        </div>
        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-ink-700" htmlFor="eventType">
            Event type<span className="ml-0.5 text-brass-600">*</span>
          </label>
          <input
            id="eventType"
            list="event-type-options"
            value={values.eventType}
            onChange={update('eventType')}
            placeholder="Concert"
            className="h-11 w-full rounded-lg border-0 bg-white px-3.5 text-[15px] text-ink-900 shadow-subtle ring-1 ring-inset ring-ink-100 transition-shadow placeholder:text-ink-300 hover:ring-ink-200 focus:ring-2 focus:ring-inset focus:ring-brass-500"
          />
          <datalist id="event-type-options">
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type} />
            ))}
          </datalist>
          {fieldErrors.eventType && (
            <p className="mt-1.5 text-xs font-medium text-flag-600" role="alert">
              {fieldErrors.eventType}
            </p>
          )}
        </div>
        <Input
          label="Total capacity"
          type="number"
          min={1}
          value={values.capacity}
          onChange={update('capacity')}
          error={fieldErrors.capacity}
          hint="The venue's limit. Ticket quantities cannot exceed it."
          required
        />
        <div className="sm:col-span-2">
          <Textarea
            label="Description"
            value={values.description}
            onChange={update('description')}
            error={fieldErrors.description}
            rows={5}
            placeholder="What happens, who is performing, what to expect."
            required
          />
        </div>
      </FieldGroup>

      <div className="rule-fade" />

      <FieldGroup title="When">
        <Input
          label="Starts"
          type="datetime-local"
          value={values.startDateTime}
          onChange={update('startDateTime')}
          error={fieldErrors.startDateTime}
          required
        />
        <Input
          label="Ends"
          type="datetime-local"
          value={values.endDateTime}
          min={values.startDateTime}
          onChange={update('endDateTime')}
          error={fieldErrors.endDateTime}
          required
        />
      </FieldGroup>

      <div className="rule-fade" />

      <FieldGroup title="Where" description="Coordinates place the venue on the map.">
        <Input
          label="Venue"
          value={values.venue}
          onChange={update('venue')}
          error={fieldErrors.venue}
          required
        />
        <Input
          label="Street address"
          value={values.address}
          onChange={update('address')}
          error={fieldErrors.address}
          required
        />
        <Input
          label="City"
          value={values.city}
          onChange={update('city')}
          error={fieldErrors.city}
          required
        />
        <Input
          label="Country"
          value={values.country}
          onChange={update('country')}
          error={fieldErrors.country}
          required
        />
        <Input
          label="Latitude"
          value={values.latitude}
          onChange={update('latitude')}
          error={fieldErrors.latitude}
          placeholder="37.983810"
          inputMode="decimal"
          hint="Optional, but both values are needed together."
        />
        <Input
          label="Longitude"
          value={values.longitude}
          onChange={update('longitude')}
          error={fieldErrors.longitude}
          placeholder="23.727539"
          inputMode="decimal"
        />
      </FieldGroup>

      {isCreate && (
        <>
          <div className="rule-fade" />

          <section>
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-ink-900">Ticket types</h3>
                <p className="mt-0.5 text-xs text-ink-400">
                  Name them whatever suits — Early Bird, Student, VIP. At least one is required.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setValues((current) => ({
                    ...current,
                    ticketTypes: [...current.ticketTypes, newTicketRow()],
                  }))
                }
              >
                Add type
              </Button>
            </div>

            <div className="space-y-3">
              {values.ticketTypes.map((row, index) => (
                <div
                  key={row.key}
                  className="grid gap-3 rounded-lg bg-paper-100 p-3.5 ring-1 ring-inset ring-ink-100 sm:grid-cols-[1fr_120px_120px_auto] sm:items-end"
                >
                  <Input
                    label={index === 0 ? 'Name' : ''}
                    value={row.name}
                    onChange={(event) => updateTicket(row.key, { name: event.target.value })}
                    placeholder="General Admission"
                  />
                  <Input
                    label={index === 0 ? 'Price (€)' : ''}
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.price}
                    onChange={(event) => updateTicket(row.key, { price: event.target.value })}
                    placeholder="0.00"
                  />
                  <Input
                    label={index === 0 ? 'Quantity' : ''}
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(event) => updateTicket(row.key, { quantity: event.target.value })}
                    placeholder="100"
                  />
                  <button
                    type="button"
                    disabled={values.ticketTypes.length === 1}
                    onClick={() =>
                      setValues((current) => ({
                        ...current,
                        ticketTypes: current.ticketTypes.filter((entry) => entry.key !== row.key),
                      }))
                    }
                    aria-label="Remove ticket type"
                    className="mb-0.5 flex h-11 w-11 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-flag-50 hover:text-flag-600 disabled:pointer-events-none disabled:opacity-30"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {fieldErrors.ticketTypes && (
              <p className="mt-2 text-xs font-medium text-flag-600" role="alert">
                {fieldErrors.ticketTypes}
              </p>
            )}

            <div className="mt-4">
              <CapacityMeter allocated={allocated} capacity={capacity} />
            </div>
          </section>
        </>
      )}

      <div className="rule-fade" />

      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          
          loading={submitting}
          disabled={isCreate && allocated > capacity}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}