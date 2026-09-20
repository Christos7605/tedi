import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { InteractionSource } from '@tedi/shared';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';
import { Event } from '../../events/entities/event.entity';

// Maps the class to interactions table and inherits the 3 fields from BaseEntity
@Entity('interactions')
@Unique('uq_interactions_user_event_source', ['userId', 'eventId', 'source'])
@Index('idx_interactions_user', ['userId'])
@Index('idx_interactions_event', ['eventId'])
@Index('idx_interactions_source', ['source'])
export class Interaction extends BaseEntity {
  // Id of the user who is interacting
  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  // There can be many interactions belonging to the same user
  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User | null;

  // Id of the event that is being interacted
  @Column({ type: 'uuid', nullable: true })
  eventId!: string | null;

  // There can be many interactions for the same event
  @ManyToOne(() => Event, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event!: Event | null;

  // Dataset identifiers for imported user or event rows with no local row
  @Column({ type: 'varchar', length: 100, nullable: true })
  externalUserRef!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  externalEventRef!: string | null;

  // Type of interaction
  @Column({ type: 'enum', enum: InteractionSource })
  source!: InteractionSource;

  // Rating on 1 to 5 scale, where Views map low, bookings map high and imported rows carry the dataset's own value
  @Column({ type: 'real' })
  rating!: number;

  // Time the interaction occured
  @Column({ type: 'timestamptz' })
  occurredAt!: Date;
}