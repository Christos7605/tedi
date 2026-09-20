import { z } from 'zod';
import { BookingStatus } from '../enums';

export const CreateBookingSchema = z.object({
  ticketTypeId: z.string().uuid(),
  numberOfTickets: z.number().int().min(1).max(10),
  // Parameter that must be true for a booking to be done
  confirmed: z.literal(true),
});
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

export const BookingSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  eventId: z.string().uuid(),
  eventTitle: z.string(),
  eventStartDateTime: z.string(),
  ticketTypeId: z.string().uuid(),
  ticketTypeName: z.string(),
  numberOfTickets: z.number().int(),
  unitPrice: z.number(),
  totalCost: z.number(),
  status: z.nativeEnum(BookingStatus),
  bookedAt: z.string(),
});
export type BookingSummary = z.infer<typeof BookingSummarySchema>;

// What the organizer can see on their own event
export const OrganizerBookingSchema = BookingSummarySchema.extend({
  attendee: z.object({
    id: z.string().uuid(),
    username: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    email: z.string(),
  }),
});
export type OrganizerBooking = z.infer<typeof OrganizerBookingSchema>;

export const paginated = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number().int(),
    page: z.number().int(),
    limit: z.number().int(),
    totalPages: z.number().int(),
  });

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};