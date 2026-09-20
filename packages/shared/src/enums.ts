// User role
export const UserRole = {
  ADMIN: 'ADMIN',
  USER: 'USER',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

// User registration status
export const UserStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

// Event status
export const EventStatus = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus];

// Booking status
export const BookingStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

// Whether a message is personal or a cancellation broadcast
export const MessageKind = {
  DIRECT: 'DIRECT',
  EVENT_CANCELLATION: 'EVENT_CANCELLATION',
} as const;
export type MessageKind = (typeof MessageKind)[keyof typeof MessageKind];

// Source of the rating of an interaction between a user and an event
export const InteractionSource = {
  VIEW: 'VIEW',
  BOOKING: 'BOOKING',
  IMPORTED: 'IMPORTED',
} as const;
export type InteractionSource = (typeof InteractionSource)[keyof typeof InteractionSource];

// Model training status
export const ModelStatus = {
  TRAINING: 'TRAINING',
  READY: 'READY',
  FAILED: 'FAILED',
} as const;
export type ModelStatus = (typeof ModelStatus)[keyof typeof ModelStatus];