import { Column, Entity, Index, OneToMany } from 'typeorm';
import { UserRole, UserStatus } from '@tedi/shared';
import { BaseEntity } from '../../common/entities/base.entity';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { Event } from '../../events/entities/event.entity';
import { Booking } from '../../bookings/entities/booking.entity';
import { Message } from '../../messages/entities/message.entity';
import { EventView } from '../../events/entities/event-view.entity';

// Maps the class to users table and inherits the 3 fields from BaseEntity
@Entity('users')
@Index('idx_users_status', ['status'])
export class User extends BaseEntity {
  // Unique username
  @Index('uq_users_username', { unique: true })
  @Column({ type: 'varchar', length: 50 })
  username!: string;

  // Hash of the password
  @Column({ type: 'varchar', length: 255, select: false })
  passwordHash!: string;

  // User's personal information
  @Column({ type: 'varchar', length: 100 })
  firstName!: string;

  @Column({ type: 'varchar', length: 100 })
  lastName!: string;

  @Index('uq_users_email', { unique: true })
  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({ type: 'varchar', length: 30 })
  phone!: string;

  @Column({ type: 'varchar', length: 255 })
  address!: string;

  @Column({ type: 'varchar', length: 100 })
  city!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  postalCode!: string | null;

  @Column({ type: 'varchar', length: 100 })
  country!: string;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true, transformer: numericTransformer })
  latitude!: number | null;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true, transformer: numericTransformer })
  longitude!: number | null;

  // User's ΑΦΜ
  @Index('uq_users_tax_id', { unique: true })
  @Column({ type: 'varchar', length: 20 })
  taxId!: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.USER })
  role!: UserRole;

  @Column({ type: 'enum', enum: UserStatus, default: UserStatus.PENDING })
  status!: UserStatus;

  // Time the user registration was reviewed
  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt!: Date | null;

  // Person who reviewed the application
  @Column({ type: 'uuid', nullable: true })
  reviewedById!: string | null;

  // Reason the user was rejected
  @Column({ type: 'varchar', length: 500, nullable: true })
  rejectionReason!: string | null;

  // Last log in time of the user
  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;

  // The user can organize many different events
  @OneToMany(() => Event, (event) => event.organizer)
  organizedEvents!: Event[];

  // The user can have many different bookings
  @OneToMany(() => Booking, (booking) => booking.attendee)
  bookings!: Booking[];

  // The user can send and receive many messages
  @OneToMany(() => Message, (message) => message.sender)
  sentMessages!: Message[];

  @OneToMany(() => Message, (message) => message.recipient)
  receivedMessages!: Message[];

  // The user can view many events
  @OneToMany(() => EventView, (view) => view.user)
  eventViews!: EventView[];
}