import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BookingStatus } from '@tedi/shared';
import { BaseEntity } from '../../common/entities/base.entity';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { User } from '../../users/entities/user.entity';
import { Event } from '../../events/entities/event.entity';
import { TicketType } from '../../ticket-types/entities/ticket-type.entity';

// Maps the class to table bookings and inherits the 3 fields from BaseEntity
@Entity('bookings')
// Fast lookups based on the eventId, attendeeId and status
@Index('idx_bookings_event', ['eventId'])
@Index('idx_bookings_attendee', ['attendeeId'])
@Index('idx_bookings_status', ['status'])
export class Booking extends BaseEntity {
  // Database index on unique booking code for fast lookup
  @Index('uq_bookings_code', { unique: true })
  @Column({ type: 'varchar', length: 20 })
  code!: string;

  // Event id
  @Column({ type: 'uuid' })
  eventId!: string;

  // There can be many bookings for a specific event id
  @ManyToOne(() => Event, (event) => event.bookings, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'event_id' })
  event!: Event;

  // Attendee id
  @Column({ type: 'uuid' })
  attendeeId!: string;

  // There can be many bookings associated with an attendee
  @ManyToOne(() => User, (user) => user.bookings, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'attendee_id' })
  attendee!: User;

  // Ticket type id
  @Column({ type: 'uuid' })
  ticketTypeId!: string;

  // There can be many bookings associated with a specific ticket type
  @ManyToOne(() => TicketType, (ticketType) => ticketType.bookings, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'ticket_type_id' })
  ticketType!: TicketType;

  @Column({ type: 'integer' })
  numberOfTickets!: number;

  // Price of the ticket type so that it can be edited safely later
  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  unitPrice!: number;

  // Total cost of the booking
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  totalCost!: number;

  @Column({ type: 'enum', enum: BookingStatus, default: BookingStatus.CONFIRMED })
  status!: BookingStatus;

  // When the booking submission happended
  @Column({ type: 'timestamptz' })
  bookedAt!: Date;

  // When the cancellation of the event, if it was canceled, happened
  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;
}