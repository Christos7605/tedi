const API_URL = import.meta.env.VITE_API_URL ?? 'https://localhost:3030/api';
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

// Absolute URL for an event cover photo, or null when there is none
export function eventPhotoUrl(eventId: string, filename: string | null): string | null {
  if (!filename) return null;
  return `${API_ORIGIN}/uploads/events/${eventId}/${filename}`;
}