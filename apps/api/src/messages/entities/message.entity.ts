import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { MessageKind } from '@tedi/shared';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities/user.entity';
import { Event } from '../../events/entities/event.entity';

// Maps the class to messages table and inherits the 3 fields of BaseEntity
@Entity('messages')
// Fast lookups based on the recipientId, senderId and eventId
@Index('idx_messages_inbox', ['recipientId', 'deletedByRecipient', 'readAt'])
@Index('idx_messages_sent', ['senderId', 'deletedBySender'])
@Index('idx_messages_event', ['eventId'])
export class Message extends BaseEntity {
  // Id of the sender as uuid
  @Column({ type: 'uuid' })
  senderId!: string;

  // There can be many messages sent by the same user
  @ManyToOne(() => User, (user) => user.sentMessages, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'sender_id' })
  sender!: User;

  // Id of the recipient as uuid
  @Column({ type: 'uuid' })
  recipientId!: string;

  // There can be many messages received by the same recipient
  @ManyToOne(() => User, (user) => user.receivedMessages, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'recipient_id' })
  recipient!: User;

  // The event id of the conversation, otherwise Null for general messages
  @Column({ type: 'uuid', nullable: true })
  eventId!: string | null;

  // There can be many messages associated with an event
  @ManyToOne(() => Event, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'event_id' })
  event!: Event | null;

  // Threading, so that replies point at the message they answer
  @Column({ type: 'uuid', nullable: true })
  parentId!: string | null;

  // There can be many messages pointing to the same parent
  @ManyToOne(() => Message, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'parent_id' })
  parent!: Message | null;

  @Column({ type: 'varchar', length: 200 })
  subject!: string;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'enum', enum: MessageKind, default: MessageKind.DIRECT })
  kind!: MessageKind;

  // Flag that remain null if the message is unread
  @Column({ type: 'timestamptz', nullable: true })
  readAt!: Date | null;

  // Soft delete that deletes the message only from the sender side
  @Column({ type: 'boolean', default: false })
  deletedBySender!: boolean;

  // Soft delete that deletes the message only from the recipient side
  @Column({ type: 'boolean', default: false })
  deletedByRecipient!: boolean;
}