import {
  BookingSummarySchema,
  OrganizerBookingSchema,
  paginated,
  type BookingSummary,
  type OrganizerBooking,
  type Paginated,
} from '@tedi/shared';
import { request } from './http';

// Actions regarding the bookings
export const bookingsApi = {
  create(
    eventId: string,
    input: { ticketTypeId: string; numberOfTickets: number },
  ): Promise<BookingSummary> {
    return request(`/events/${eventId}/bookings`, {
      method: 'POST',
      body: { ...input, confirmed: true },
      schema: BookingSummarySchema,
    });
  },

  mine(query: { page?: number; limit?: number } = {}): Promise<Paginated<BookingSummary>> {
    return request('/bookings/me', {
      query: { ...query },
      schema: paginated(BookingSummarySchema),
    });
  },

  forEvent(
    eventId: string,
    query: { page?: number; limit?: number } = {},
  ): Promise<Paginated<OrganizerBooking>> {
    return request(`/events/${eventId}/bookings`, {
      query: { ...query },
      schema: paginated(OrganizerBookingSchema),
    });
  },

  detail(id: string): Promise<BookingSummary> {
    return request(`/bookings/${id}`, { schema: BookingSummarySchema });
  },
};