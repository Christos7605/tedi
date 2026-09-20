import { z } from 'zod';

export * from './enums';
export * from './dto/auth';
export * from './dto/booking';
export * from './dto/event';
export * from './dto/message';
export * from './dto/export';
export * from './dto/recommendation';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  database: z.enum(['connected', 'disconnected']),
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;