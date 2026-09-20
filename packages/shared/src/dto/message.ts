import { z } from 'zod';
import { MessageKind } from '../enums';

export const MessagePartySchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  firstName: z.string(),
  lastName: z.string(),
});
export type MessageParty = z.infer<typeof MessagePartySchema>;

// What a row on the inbox or sent folders displays
export const MessageViewSchema = z.object({
  id: z.string().uuid(),
  subject: z.string(),
  body: z.string(),
  kind: z.nativeEnum(MessageKind),
  eventId: z.string().uuid().nullable(),
  eventTitle: z.string().nullable(),
  parentId: z.string().uuid().nullable(),
  sender: MessagePartySchema,
  recipient: MessagePartySchema,
  readAt: z.string().nullable(),
  createdAt: z.string(),
});
export type MessageView = z.infer<typeof MessageViewSchema>;

export const SendMessageSchema = z.object({
  recipientId: z.string().uuid(),
  eventId: z.string().uuid(),
  subject: z.string().min(1).max(200),
  body: z.string().min(1).max(5000),
});
export type SendMessageInput = z.infer<typeof SendMessageSchema>;

export const ReplyMessageSchema = z.object({
  body: z.string().min(1).max(5000),
});
export type ReplyMessageInput = z.infer<typeof ReplyMessageSchema>;

export const UnreadCountSchema = z.object({ unread: z.number().int() });
export type UnreadCount = z.infer<typeof UnreadCountSchema>;

export const ContactOptionSchema = MessagePartySchema.extend({
  eventId: z.string().uuid(),
  eventTitle: z.string(),
  relation: z.enum(['ORGANIZER', 'ATTENDEE']),
});
export type ContactOption = z.infer<typeof ContactOptionSchema>;