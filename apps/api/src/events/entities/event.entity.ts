import {
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { EventStatus } from '@tedi/shared';
import { BaseEntity } from '../../common/entities/base.entity';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { User } from '../../users/entities/user.entity';
import { Category } from './category.entity';
import { EventPhoto } from './event-photo.entity';
import { EventView } from './event-view.entity';
import { TicketType } from '../../ticket-types/entities/ticket-type.entity';
import { Booking } from '../../bookings/entities/booking.entity';

// Maps the class to the events table and inherits the 3 fields from BaseEntity
@Entity('events')
// Fast lookups based on status, startDateTime, organizerId, city and country
@Index('idx_events_status_start', ['status', 'startDateTime'])
@Index('idx_events_organizer', ['organizerId'])
@Index('idx_events_city', ['city'])
@Index('idx_events_country', ['country'])
export class Event extends BaseEntity {
  // Database index on the event code for fast lookup
  @Index('uq_events_code', { unique: true })
  @Column({ type: 'varchar', length: 20 })
  code!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  // Event type
  @Column({ type: 'varchar', length: 100 })
  eventType!: string;

  // Event venue
  @Column({ type: 'varchar', length: 200 })
  venue!: string;

  @Column({ type: 'varchar', length: 255 })
  address!: string;

  @Column({ type: 'varchar', length: 100 })
  city!: string;

  @Column({ type: 'varchar', length: 100 })
  country!: string;

  // Geolocation which is optional
  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true, transformer: numericTransformer })
  latitude!: number | null;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true, transformer: numericTransformer })
  longitude!: number | null;

  // Start time and end time
  @Column({ type: 'timestamptz' })
  startDateTime!: Date;

  @Column({ type: 'timestamptz' })
  endDateTime!: Date;

  // Total capacity for this event
  @Column({ type: 'integer' })
  capacity!: number;

  // Number of reserved seats for this event
  @Column({ type: 'integer', default: 0 })
  reservedSeats!: number;

  @Column({ type: 'enum', enum: EventStatus, default: EventStatus.DRAFT })
  status!: EventStatus;

  @Column({ type: 'text' })
  description!: string;

  // Free-text search
  @Column({
    type: 'tsvector',
    nullable: true,
    select: false,
    generatedType: 'STORED',
    asExpression: `
      setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
      setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
      setweight(to_tsvector('simple', coalesce(venue, '')), 'C') ||
      setweight(to_tsvector('simple', coalesce(city, '')), 'C')
    `,
  })
  searchVector!: string | null;

  // Published time, cancelled time and cancellation reason
  @Column({ type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  cancellationReason!: string | null;

  // Organizer of this event as a uuid
  @Column({ type: 'uuid' })
  organizerId!: string;

  // There can be many events belonging to the same organizer
  @ManyToOne(() => User, (user) => user.organizedEvents, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'organizer_id' })
  organizer!: User;

  // There can be many events belonging to many categories
  @ManyToMany(() => Category, (category) => category.events, { cascade: false })
  @JoinTable({
    name: 'event_categories',
    joinColumn: { name: 'event_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'category_id', referencedColumnName: 'id' },
  })
  categories!: Category[];

  // One event can have many ticket types
  @OneToMany(() => TicketType, (ticketType) => ticketType.event, { cascade: ['insert', 'update'] })
  ticketTypes!: TicketType[];

  // One event can have many different bookings
  @OneToMany(() => Booking, (booking) => booking.event)
  bookings!: Booking[];

  // One event can have many different photos
  @OneToMany(() => EventPhoto, (photo) => photo.event, { cascade: true })
  photos!: EventPhoto[];

  // One event can have many views from other users
  @OneToMany(() => EventView, (view) => view.event)
  views!: EventView[];
}