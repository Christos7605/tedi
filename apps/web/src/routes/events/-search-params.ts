import { z } from 'zod';
import type { EventSearchQuery } from '../../api/events';

export const EVENT_SORTS = [
  'relevance',
  'date_asc',
  'date_desc',
  'price_asc',
  'price_desc',
  'title_asc',
] as const;

export const eventSearchSchema = z.object({
  // Free text search over title, description, venue and city
  q: z.string().trim().max(200).optional().catch(undefined),
  // Categories
  category: z.array(z.string()).optional().catch(undefined),
  dateFrom: z.string().optional().catch(undefined),
  dateTo: z.string().optional().catch(undefined),
  minPrice: z.number().min(0).optional().catch(undefined),
  maxPrice: z.number().min(0).optional().catch(undefined),
  city: z.string().trim().max(100).optional().catch(undefined),
  availableOnly: z.boolean().optional().catch(undefined),
  // Parameter to include events that have already finished
  includePast: z.boolean().optional().catch(undefined),
  sort: z.enum(EVENT_SORTS).optional().catch(undefined),
  page: z.number().int().min(1).catch(1),
  limit: z.number().int().min(6).max(48).catch(12),
});

export type EventSearchParams = z.infer<typeof eventSearchSchema>;

export const DEFAULT_SEARCH: EventSearchParams = { page: 1, limit: 12 };

// Function to translat URL parameters to the API query
export function toApiQuery(params: EventSearchParams): EventSearchQuery {
  return {
    page: params.page,
    limit: params.limit,
    q: params.q || undefined,
    category: params.category?.length ? params.category : undefined,
    dateFrom: params.dateFrom ? `${params.dateFrom}T00:00:00.000Z` : undefined,
    dateTo: params.dateTo ? `${params.dateTo}T23:59:59.999Z` : undefined,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    city: params.city || undefined,
    availableOnly: params.availableOnly || undefined,
    includeCompleted: params.includePast || undefined,
    sort: params.sort,
  };
}

export function hasActiveFilters(params: EventSearchParams): boolean {
  return Boolean(
    params.q ||
      params.category?.length ||
      params.dateFrom ||
      params.dateTo ||
      params.minPrice !== undefined ||
      params.maxPrice !== undefined ||
      params.city ||
      params.availableOnly ||
      params.includePast,
  );
}