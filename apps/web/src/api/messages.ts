import {
  ContactOptionSchema,
  MessageViewSchema,
  UnreadCountSchema,
  paginated,
  type ContactOption,
  type MessageView,
  type Paginated,
  type UnreadCount,
} from '@tedi/shared';
import { z } from 'zod';
import { request } from './http';

// Actions related to messages
export const messagesApi = {
  inbox(
    query: { page?: number; limit?: number; unreadOnly?: boolean } = {},
  ): Promise<Paginated<MessageView>> {
    return request('/messages/inbox', {
      query: { ...query },
      schema: paginated(MessageViewSchema),
    });
  },

  sent(query: { page?: number; limit?: number } = {}): Promise<Paginated<MessageView>> {
    return request('/messages/sent', { query: { ...query }, schema: paginated(MessageViewSchema) });
  },

  unreadCount(): Promise<UnreadCount> {
    return request('/messages/unread-count', { schema: UnreadCountSchema });
  },

  contacts(): Promise<ContactOption[]> {
    return request('/messages/contacts', { schema: z.array(ContactOptionSchema) });
  },

  send(input: {
    recipientId: string;
    eventId: string;
    subject: string;
    body: string;
  }): Promise<MessageView> {
    return request('/messages', { method: 'POST', body: input, schema: MessageViewSchema });
  },

  reply(id: string, body: string): Promise<MessageView> {
    return request(`/messages/${id}/reply`, {
      method: 'POST',
      body: { body },
      schema: MessageViewSchema,
    });
  },

  detail(id: string): Promise<MessageView> {
    return request(`/messages/${id}`, { schema: MessageViewSchema });
  },

  thread(id: string): Promise<MessageView[]> {
    return request(`/messages/${id}/thread`, { schema: z.array(MessageViewSchema) });
  },

  markRead(id: string): Promise<MessageView> {
    return request(`/messages/${id}/read`, { method: 'PATCH', schema: MessageViewSchema });
  },

  remove(id: string): Promise<{ deleted: true }> {
    return request(`/messages/${id}`, { method: 'DELETE' });
  },
};