import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Event } from './event.entity';

// Maps the class to event_photos table and inherits the 3 fields from BaseEntity
@Entity('event_photos')
// Fast lookup based on the eventId
@Index('idx_event_photos_event', ['eventId'])
export class EventPhoto extends BaseEntity {
  // Id of the event as uuid
  @Column({ type: 'uuid' })
  eventId!: string;

  // There can be many photos associated with an event
  @ManyToOne(() => Event, (event) => event.photos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'event_id' })
  event!: Event;

  // Stored photo filename on disk
  @Column({ type: 'varchar', length: 255 })
  filename!: string;

  @Column({ type: 'varchar', length: 255 })
  originalName!: string;

  @Column({ type: 'varchar', length: 100 })
  mimeType!: string;

  @Column({ type: 'integer' })
  sizeBytes!: number;

  // Display order in the gallery
  @Column({ type: 'integer', default: 0 })
  sortOrder!: number;

  // Flag to signify whether this photo is a cover photo of the event (exactly 1 is)
  @Column({ type: 'boolean', default: false })
  isCover!: boolean;
}