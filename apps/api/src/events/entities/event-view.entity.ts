import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';
import { Event } from './event.entity';

// Maps the class to events_views table and inherits the 3 fields from BaseEntity
@Entity('event_views')
// One row per (user, event) with a counter rather than one row per page view,
// so that the training model sees how strongly did this user engage with this event
@Unique('uq_event_views_user_event', ['userId', 'eventId'])
// Fast lookup based on userId
@Index('idx_event_views_user', ['userId'])
export class EventView extends BaseEntity {
  // Id of the user that viewed this event as uuid
  @Column({ type: 'uuid' })
  userId!: string;

  // There can be many event views that have been viewed by the same user
  @ManyToOne(() => User, (user) => user.eventViews, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  // Id of the event as uuid
  @Column({ type: 'uuid' })
  eventId!: string;

  // There can be many event views for the same event
  @ManyToOne(() => Event, (event) => event.views, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'event_id' })
  event!: Event;

  // View count for the specific user for the specific event
  @Column({ type: 'integer', default: 1 })
  viewCount!: number;

  // Last view of the event by this user
  @Column({ type: 'timestamptz' })
  lastViewedAt!: Date;
}