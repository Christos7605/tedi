import {
  CategoryViewSchema,
  EventDetailSchema,
  EventSummarySchema,
  paginated,
  type CategoryView,
  type CreateEventInput,
  type EventDetail,
  type EventStatus,
  type EventSummary,
  type Paginated,
  type UpdateEventInput,
} from '@tedi/shared';
import { z } from 'zod';
import { request, uploadFile } from './http';

// Interface of the event search query
export interface EventSearchQuery {
  page?: number;
  limit?: number;
  q?: string;
  category?: string[];
  dateFrom?: string;
  dateTo?: string;
  minPrice?: number;
  maxPrice?: number;
  city?: string;
  country?: string;
  availableOnly?: boolean;
  includeCancelled?: boolean;
  includeCompleted?: boolean;
  sort?: 'date_asc' | 'date_desc' | 'price_asc' | 'price_desc' | 'title_asc' | 'relevance';
}

const PhotoViewSchema = z.object({
  id: z.string().uuid(),
  filename: z.string(),
  originalName: z.string(),
  url: z.string(),
  isCover: z.boolean(),
  sortOrder: z.number().int(),
});
export type PhotoView = z.infer<typeof PhotoViewSchema>;

// Actions related to the events
export const eventsApi = {
  search(query: EventSearchQuery = {}): Promise<Paginated<EventSummary>> {
    return request('/events', {
      query: { ...query },
      schema: paginated(EventSummarySchema),
      anonymous: true,
    });
  },

  detail(id: string): Promise<EventDetail> {
    return request(`/events/${id}`, { schema: EventDetailSchema });
  },

  mine(query: { page?: number; limit?: number; status?: EventStatus } = {}): Promise<
    Paginated<EventSummary>
  > {
    return request('/events/mine', { query: { ...query }, schema: paginated(EventSummarySchema) });
  },

  create(input: CreateEventInput): Promise<EventDetail> {
    return request('/events', { method: 'POST', body: input, schema: EventDetailSchema });
  },

  update(id: string, input: UpdateEventInput): Promise<EventDetail> {
    return request(`/events/${id}`, { method: 'PATCH', body: input, schema: EventDetailSchema });
  },

  publish(id: string): Promise<EventDetail> {
    return request(`/events/${id}/publish`, { method: 'PATCH', schema: EventDetailSchema });
  },

  cancel(id: string, reason: string): Promise<EventDetail> {
    return request(`/events/${id}/cancel`, {
      method: 'PATCH',
      body: { reason },
      schema: EventDetailSchema,
    });
  },

  remove(id: string): Promise<{ deleted: true }> {
    return request(`/events/${id}`, { method: 'DELETE' });
  },

  categories(): Promise<CategoryView[]> {
    return request('/categories', { schema: z.array(CategoryViewSchema), anonymous: true });
  },

  photos(eventId: string): Promise<PhotoView[]> {
    return request(`/events/${eventId}/photos`, {
      schema: z.array(PhotoViewSchema),
      anonymous: true,
    });
  },

  uploadPhoto(eventId: string, file: File): Promise<PhotoView> {
    return uploadFile(`/events/${eventId}/photos`, file, { schema: PhotoViewSchema });
  },

  setCoverPhoto(eventId: string, photoId: string): Promise<PhotoView> {
    return request(`/events/${eventId}/photos/${photoId}/cover`, {
      method: 'PATCH',
      schema: PhotoViewSchema,
    });
  },

  deletePhoto(eventId: string, photoId: string): Promise<{ deleted: true }> {
    return request(`/events/${eventId}/photos/${photoId}`, { method: 'DELETE' });
  },
};