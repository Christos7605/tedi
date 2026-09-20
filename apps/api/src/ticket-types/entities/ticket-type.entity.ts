import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { Event } from '../../events/entities/event.entity';
import { Booking } from '../../bookings/entities/booking.entity';

// Maps the class to ticket_types table and inherits the 3 fields from BaseEntity
@Entity('ticket_types')
@Unique('uq_ticket_types_event_code', ['eventId', 'code'])
@Index('idx_ticket_types_event', ['eventId'])
export class TicketType extends BaseEntity {
  // Ticket type code, unique per event
  @Column({ type: 'varchar', length: 20 })
  code!: string;

  // Id of the event
  @Column({ type: 'uuid' })
  eventId!: string;

  // There can be many ticket types associated with the same event
  @ManyToOne(() => Event, (event) => event.ticketTypes, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'event_id' })
  event!: Event;

  // Name of the type
  @Column({ type: 'varchar', length: 100 })
  name!: string;

  // Numeric price of the type
  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numericTransformer })
  price!: number;

  // Total seats allocated to this type
  @Column({ type: 'integer' })
  quantity!: number;

  // Remaining seats for this type
  @Column({ type: 'integer' })
  available!: number;

  // There can be many ticket types associated with the same booking
  @OneToMany(() => Booking, (booking) => booking.ticketType)
  bookings!: Booking[];
}