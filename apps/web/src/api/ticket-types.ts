import { TicketTypeViewSchema, type TicketTypeView } from '@tedi/shared';
import { z } from 'zod';
import { request } from './http';

export interface TicketTypeInput {
  name: string;
  price: number;
  quantity: number;
}

// Actions related to ticket types
export const ticketTypesApi = {
  list(eventId: string): Promise<TicketTypeView[]> {
    return request(`/events/${eventId}/ticket-types`, { schema: z.array(TicketTypeViewSchema) });
  },

  create(eventId: string, input: TicketTypeInput): Promise<TicketTypeView> {
    return request(`/events/${eventId}/ticket-types`, {
      method: 'POST',
      body: input,
      schema: TicketTypeViewSchema,
    });
  },

  update(
    eventId: string,
    ticketTypeId: string,
    input: Partial<TicketTypeInput>,
  ): Promise<TicketTypeView> {
    return request(`/events/${eventId}/ticket-types/${ticketTypeId}`, {
      method: 'PATCH',
      body: input,
      schema: TicketTypeViewSchema,
    });
  },

  remove(eventId: string, ticketTypeId: string): Promise<{ deleted: true }> {
    return request(`/events/${eventId}/ticket-types/${ticketTypeId}`, { method: 'DELETE' });
  },
};