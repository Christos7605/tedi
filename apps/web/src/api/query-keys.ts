import type { EventSearchQuery } from './events';
import type { UserListQuery } from './users';

// Every Query key in one place
export const qk = {
  health: ['health'] as const,

  auth: {
    me: ['auth', 'me'] as const,
    usernameAvailable: (username: string) => ['auth', 'username-available', username] as const,
  },

  users: {
    all: ['users'] as const,
    list: (query: UserListQuery) => ['users', 'list', query] as const,
    detail: (id: string) => ['users', 'detail', id] as const,
  },

  events: {
    all: ['events'] as const,
    search: (query: EventSearchQuery) => ['events', 'search', query] as const,
    detail: (id: string) => ['events', 'detail', id] as const,
    mine: (query: Record<string, unknown>) => ['events', 'mine', query] as const,
    photos: (id: string) => ['events', 'photos', id] as const,
    categories: ['events', 'categories'] as const,
    ticketTypes: (eventId: string) => ['events', 'ticket-types', eventId] as const,
  },

  bookings: {
    all: ['bookings'] as const,
    mine: (query: Record<string, unknown>) => ['bookings', 'mine', query] as const,
    forEvent: (eventId: string, query: Record<string, unknown>) =>
      ['bookings', 'event', eventId, query] as const,
    detail: (id: string) => ['bookings', 'detail', id] as const,
  },

  messages: {
    all: ['messages'] as const,
    inbox: (query: Record<string, unknown>) => ['messages', 'inbox', query] as const,
    sent: (query: Record<string, unknown>) => ['messages', 'sent', query] as const,
    unread: ['messages', 'unread'] as const,
    contacts: ['messages', 'contacts'] as const,
    detail: (id: string) => ['messages', 'detail', id] as const,
    thread: (id: string) => ['messages', 'thread', id] as const,
  },

  recommendations: {
    all: ['recommendations'] as const,
    forUser: (limit: number) => ['recommendations', 'me', limit] as const,
    models: ['recommendations', 'models'] as const,
  },
} as const;