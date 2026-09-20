import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';

// Class to create human readable codes for events, bookings and ticket types
@Injectable()
export class CodeGeneratorService {
  async nextEventCode(manager: EntityManager): Promise<string> {
    const rows: Array<{ value: string }> = await manager.query(
      `SELECT nextval('event_code_seq')::text AS value`,
    );
    return `EV${rows[0].value}`;
  }

  async nextBookingCode(manager: EntityManager): Promise<string> {
    const rows: Array<{ value: string }> = await manager.query(
      `SELECT nextval('booking_code_seq')::text AS value`,
    );
    return `B${rows[0].value}`;
  }

  // Ticket codes are unique per event only, so they are positional based on the index we are
  nextTicketTypeCode(index: number): string {
    return `T${index + 1}`;
  }
}