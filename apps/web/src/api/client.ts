import { HealthResponseSchema, type HealthResponse } from '@tedi/shared';

const BASE = import.meta.env.VITE_API_URL ?? 'https://localhost:3030/api';

// Sample endpoint to get the health of the database
export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch(`${BASE}/health`, { credentials: 'include' });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return HealthResponseSchema.parse(await res.json());
}