import { z } from 'zod';
import { EventStatus } from '../enums';

export const TicketTypeInputSchema = z.object({
  name: z.string().min(1).max(100),
  price: z.number().min(0).max(99_999.99),
  quantity: z.number().int().min(1).max(1_000_000),
});
export type TicketTypeInput = z.infer<typeof TicketTypeInputSchema>;

export const TicketTypeViewSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  price: z.number(),
  quantity: z.number().int(),
  available: z.number().int(),
});
export type TicketTypeView = z.infer<typeof TicketTypeViewSchema>;

export const CategoryViewSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  nameEl: z.string().nullable(),
});
export type CategoryView = z.infer<typeof CategoryViewSchema>;

export const CreateEventSchema = z
  .object({
    title: z.string().min(3).max(200),
    categoryIds: z.array(z.string().uuid()).min(1, 'Select at least one category').max(5),
    eventType: z.string().min(1).max(100),
    venue: z.string().min(1).max(200),
    address: z.string().min(1).max(255),
    city: z.string().min(1).max(100),
    country: z.string().min(1).max(100),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    startDateTime: z.string().datetime(),
    endDateTime: z.string().datetime(),
    capacity: z.number().int().min(1).max(1_000_000),
    description: z.string().min(1).max(10_000),
    ticketTypes: z.array(TicketTypeInputSchema).min(1).max(20),
  })
  .refine((d) => new Date(d.endDateTime) > new Date(d.startDateTime), {
    message: 'The end time must be after the start time',
    path: ['endDateTime'],
  })
  .refine(
    (d) => d.ticketTypes.reduce((sum, t) => sum + t.quantity, 0) <= d.capacity,
    { message: 'Total ticket quantity exceeds the capacity of the event', path: ['ticketTypes'] },
  )
  .refine((d) => (d.latitude === undefined) === (d.longitude === undefined), {
    message: 'Latitude and longitude must be provided together',
    path: ['longitude'],
  });
export type CreateEventInput = z.infer<typeof CreateEventSchema>;

export const UpdateEventSchema = z.object({
  title: z.string().min(3).max(200).optional(),
  categoryIds: z.array(z.string().uuid()).min(1).max(5).optional(),
  eventType: z.string().min(1).max(100).optional(),
  venue: z.string().min(1).max(200).optional(),
  address: z.string().min(1).max(255).optional(),
  city: z.string().min(1).max(100).optional(),
  country: z.string().min(1).max(100).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  startDateTime: z.string().datetime().optional(),
  endDateTime: z.string().datetime().optional(),
  capacity: z.number().int().min(1).max(1_000_000).optional(),
  description: z.string().min(1).max(10_000).optional(),
});
export type UpdateEventInput = z.infer<typeof UpdateEventSchema>;

export const CancelEventSchema = z.object({
  reason: z.string().min(3).max(500),
});
export type CancelEventInput = z.infer<typeof CancelEventSchema>;

export const OrganizerSummarySchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  firstName: z.string(),
  lastName: z.string(),
});
export type OrganizerSummary = z.infer<typeof OrganizerSummarySchema>;

export const EventSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  title: z.string(),
  eventType: z.string(),
  categories: z.array(CategoryViewSchema),
  venue: z.string(),
  city: z.string(),
  country: z.string(),
  startDateTime: z.string(),
  endDateTime: z.string(),
  status: z.nativeEnum(EventStatus),
  capacity: z.number().int(),
  reservedSeats: z.number().int(),
  availableSeats: z.number().int(),
  minPrice: z.number().nullable(),
  maxPrice: z.number().nullable(),
  coverPhoto: z.string().nullable(),
});
export type EventSummary = z.infer<typeof EventSummarySchema>;

export const EventDetailSchema = EventSummarySchema.extend({
  address: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  description: z.string(),
  organizer: OrganizerSummarySchema,
  ticketTypes: z.array(TicketTypeViewSchema),
  photos: z.array(z.string()),
  publishedAt: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  cancellationReason: z.string().nullable(),
  bookingCount: z.number().int(),
  canBook: z.boolean(),
});
export type EventDetail = z.infer<typeof EventDetailSchema>;