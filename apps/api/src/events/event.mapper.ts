import { EventStatus, type CategoryView, type EventDetail, type EventSummary, type TicketTypeView } from '@tedi/shared';
import { Event } from './entities/event.entity';
import { Category } from './entities/category.entity';
import { TicketType } from '../ticket-types/entities/ticket-type.entity';

// Function to display correctly a category
export function toCategoryView(category: Category): CategoryView {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    nameEl: category.nameEl,
  };
}

// Function to display correctly a ticket type
export function toTicketTypeView(ticketType: TicketType): TicketTypeView {
  return {
    id: ticketType.id,
    code: ticketType.code,
    name: ticketType.name,
    price: Number(ticketType.price),
    quantity: ticketType.quantity,
    available: ticketType.available,
  };
}

// Function to display correctly the summary of an event
export function toEventSummary(event: Event): EventSummary {
  const prices = (event.ticketTypes ?? []).map((t) => Number(t.price));
  const cover =
    (event.photos ?? []).find((photo) => photo.isCover) ?? (event.photos ?? [])[0] ?? null;

  return {
    id: event.id,
    code: event.code,
    title: event.title,
    eventType: event.eventType,
    categories: (event.categories ?? []).map(toCategoryView),
    venue: event.venue,
    city: event.city,
    country: event.country,
    startDateTime: event.startDateTime.toISOString(),
    endDateTime: event.endDateTime.toISOString(),
    status: event.status,
    capacity: event.capacity,
    reservedSeats: event.reservedSeats,
    availableSeats: event.capacity - event.reservedSeats,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    coverPhoto: cover ? cover.filename : null,
  };
}

// Function to display correctly the details of an event
export function toEventDetail(event: Event, bookingCount: number): EventDetail {
  const ticketTypes = (event.ticketTypes ?? []).map(toTicketTypeView);

  // An event can be booked only if it is published, or upcoming or not sold out
  const canBook =
    event.status === EventStatus.PUBLISHED &&
    event.startDateTime.getTime() > Date.now() &&
    event.reservedSeats < event.capacity &&
    ticketTypes.some((t) => t.available > 0);

  return {
    ...toEventSummary(event),
    address: event.address,
    latitude: event.latitude === null ? null : Number(event.latitude),
    longitude: event.longitude === null ? null : Number(event.longitude),
    description: event.description,
    organizer: {
      id: event.organizer.id,
      username: event.organizer.username,
      firstName: event.organizer.firstName,
      lastName: event.organizer.lastName,
    },
    ticketTypes,
    photos: (event.photos ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((photo) => photo.filename),
    publishedAt: event.publishedAt ? event.publishedAt.toISOString() : null,
    cancelledAt: event.cancelledAt ? event.cancelledAt.toISOString() : null,
    cancellationReason: event.cancellationReason,
    bookingCount,
    canBook,
  };
}