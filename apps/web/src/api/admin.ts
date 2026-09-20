import { downloadFile, request } from './http';

// Actions that an admin can make
export const adminApi = {
  downloadEventsXml(): Promise<void> {
    return downloadFile('/export/events.xml', 'events.xml');
  },

  downloadEventsJson(): Promise<void> {
    return downloadFile('/export/events.json', 'events.json');
  },

  downloadDtd(): Promise<void> {
    return downloadFile('/export/events.dtd', 'events.dtd');
  },

  // Checks immediately to see if any published events are completed
  completeExpiredEvents(): Promise<{ completed: number }> {
    return request('/events/maintenance/complete-expired', { method: 'POST' });
  },
};