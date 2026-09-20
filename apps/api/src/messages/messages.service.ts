import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import {
  BookingStatus,
  MessageKind,
  type ContactOption,
  type MessageParty,
  type MessageView,
  type Paginated,
} from '@tedi/shared';
import { Message } from './entities/message.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { Event } from '../events/entities/event.entity';
import { User } from '../users/entities/user.entity';
import { paginate } from '../common/dto/pagination.dto';
import type { SendMessageDto } from './dto/message.dto';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// Relations needed to render a message view
const VIEW_RELATIONS = { sender: true, recipient: true, event: true } as const;

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Function for a user who has a booking for an event to communicate with the organizer
  async send(dto: SendMessageDto, user: AuthenticatedUser): Promise<MessageView> {
    // We ensure we do not send a message to ourselves
    if (dto.recipientId === user.id) {
      throw new ForbiddenException('You cannot send a message to yourself');
    }

    // Make sure a booking has been established first
    await this.assertBookingRelationship(dto.eventId, user, dto.recipientId);

    // Create and save the new message between the user and the recipient
    const repo = this.dataSource.getRepository(Message);
    const saved = await repo.save(
      repo.create({
        senderId: user.id,
        recipientId: dto.recipientId,
        eventId: dto.eventId,
        subject: dto.subject,
        body: dto.body,
        kind: MessageKind.DIRECT,
      }),
    );

    // Return the message
    return this.findOneRaw(saved.id);
  }

  // Function to reply to a message, inheriting the counterparty, event and subject of its parent
  async reply(parentId: string, body: string, user: AuthenticatedUser): Promise<MessageView> {
    const repo = this.dataSource.getRepository(Message);
    // Find the parent message
    const parent = await repo.findOne({ where: { id: parentId } });

    if (!parent) throw new NotFoundException('Message not found');

    // Check if the recipient was the previous sender and vice versa
    if (parent.senderId !== user.id && parent.recipientId !== user.id) {
      throw new ForbiddenException('You are not a participant in this conversation');
    }

    // Find the recipient and the subject
    const recipientId = parent.senderId === user.id ? parent.recipientId : parent.senderId;
    const subject = parent.subject.startsWith('Re: ') ? parent.subject : `Re: ${parent.subject}`;

    // Create and save the message reply
    const saved = await repo.save(
      repo.create({
        senderId: user.id,
        recipientId,
        eventId: parent.eventId,
        parentId: parent.parentId ?? parent.id,
        subject,
        body,
        kind: MessageKind.DIRECT,
      }),
    );

    // Return the message
    return this.findOneRaw(saved.id);
  }

  // Function to broadcast a cancellation message to all users who have booked the event
  async broadcastEventCancellation(
    eventId: string,
    organizerId: string,
    attendeeIds: string[],
    reason: string,
    manager?: EntityManager,
  ): Promise<number> {
    // Check if the event has any attendees
    if (attendeeIds.length === 0) return 0;

    // Find the cancelled event
    const em = manager ?? this.dataSource.manager;
    const event = await em.findOne(Event, { where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found');

    // Find the recipients apart from the organizer
    const recipients = attendeeIds.filter((id) => id !== organizerId);
    if (recipients.length === 0) return 0;

    // Create the cancellation message for each recipient
    const messages = recipients.map((recipientId) =>
      em.create(Message, {
        senderId: organizerId,
        recipientId,
        eventId,
        subject: `Ακύρωση εκδήλωσης: ${event.title}`,
        body:
          `Η εκδήλωση "${event.title}" της ${event.startDateTime.toLocaleString('el-GR')} ακυρώθηκε.\n\n` +
          `Αιτιολογία: ${reason}\n\n` +
          `Η κράτησή σας έχει σημανθεί ως ακυρωμένη. Λυπούμαστε για την αναστάτωση.`,
        kind: MessageKind.EVENT_CANCELLATION,
      }),
    );

    // Save the messages and return their count
    await em.save(Message, messages);
    this.logger.log(`Cancellation notice sent to ${messages.length} attendee(s) of ${event.code}`);
    return messages.length;
  }

  // Function to return the inbox of a user
  async inbox(
    user: AuthenticatedUser,
    page: number,
    limit: number,
    unreadOnly = false,
  ): Promise<Paginated<MessageView>> {
    // Join the messages with the recipients, senders, events
    const qb = this.dataSource
      .getRepository(Message)
      .createQueryBuilder('message')
      .leftJoinAndSelect('message.sender', 'sender')
      .leftJoinAndSelect('message.recipient', 'recipient')
      .leftJoinAndSelect('message.event', 'event')
      .where('message.recipientId = :userId', { userId: user.id })
      // Make sure to display the messages not deleted by the user
      .andWhere('message.deletedByRecipient = false');

    // Display only the unread messages flag
    if (unreadOnly) {
      qb.andWhere('message.readAt IS NULL');
    }

    // Paginate the messages and return them sanitized
    const [rows, total] = await qb
      .orderBy('message.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(rows.map((row) => this.toView(row)), total, page, limit);
  }

  // Function for a user to view his sent messages
  async sent(user: AuthenticatedUser, page: number, limit: number): Promise<Paginated<MessageView>> {
    // Find the messages sent by the user and not deleted by him and return them paginated
    const [rows, total] = await this.dataSource.getRepository(Message).findAndCount({
      where: { senderId: user.id, deletedBySender: false },
      relations: VIEW_RELATIONS,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return paginate(rows.map((row) => this.toView(row)), total, page, limit);
  }

  // Function to show the unread messages count indicator of a user
  async unreadCount(user: AuthenticatedUser): Promise<{ unread: number }> {
    const unread = await this.dataSource.getRepository(Message).count({
      // Return the messages when the user is recipient, not deleted by him and not already read
      where: { recipientId: user.id, deletedByRecipient: false, readAt: IsNull() },
    });
    return { unread };
  }

  // Function for a user to open a message as its recipient marks it read
  async findOne(id: string, user: AuthenticatedUser): Promise<MessageView> {
    const repo = this.dataSource.getRepository(Message);
    const message = await repo.findOne({ where: { id }, relations: VIEW_RELATIONS });

    if (!message) throw new NotFoundException('Message not found');
    this.assertParticipant(message, user);

    // Mark the message as read now
    if (message.recipientId === user.id && message.readAt === null) {
      message.readAt = new Date();
      await repo.update({ id }, { readAt: message.readAt });
    }

    // Return the message sanitized
    return this.toView(message);
  }

  // Function for a user to view the whole conversation
  async thread(id: string, user: AuthenticatedUser): Promise<MessageView[]> {
    const repo = this.dataSource.getRepository(Message);
    const message = await repo.findOne({ where: { id } });
    if (!message) throw new NotFoundException('Message not found');
    this.assertParticipant(message, user);

    // Start from the root of the conversation
    const rootId = message.parentId ?? message.id;
    const rows = await repo.find({
      where: [{ id: rootId }, { parentId: rootId }],
      relations: VIEW_RELATIONS,
      order: { createdAt: 'ASC' },
    });

    // Return the messages sanitized and make sure the were not deleted by the paticipants
    return rows
      .filter((row) => this.visibleTo(row, user.id))
      .map((row) => this.toView(row));
  }

  // Function for a user to mark a message as read
  async markRead(id: string, user: AuthenticatedUser): Promise<MessageView> {
    const repo = this.dataSource.getRepository(Message);
    const message = await repo.findOne({ where: { id }, relations: VIEW_RELATIONS });

    if (!message) throw new NotFoundException('Message not found');
    if (message.recipientId !== user.id) {
      throw new ForbiddenException('Only the recipient can mark a message as read');
    }

    // Mark the message as read if not already marked and update the db
    if (message.readAt === null) {
      message.readAt = new Date();
      await repo.update({ id }, { readAt: message.readAt });
    }

    // Return the message sanitized
    return this.toView(message);
  }

  // Function for a user to remove a message from inbox or sent
  async remove(id: string, user: AuthenticatedUser): Promise<{ deleted: true }> {
    // Find the message and assert the user is participant to this message
    const repo = this.dataSource.getRepository(Message);
    const message = await repo.findOne({ where: { id } });

    if (!message) throw new NotFoundException('Message not found');
    this.assertParticipant(message, user);

    // Determine who deleted the message
    if (message.senderId === user.id) message.deletedBySender = true;
    if (message.recipientId === user.id) message.deletedByRecipient = true;

    // If both of them have deleted it, replies would be orphaned, so we detach them first
    if (message.deletedBySender && message.deletedByRecipient) {
      await repo.update({ parentId: id }, { parentId: null });
      await repo.delete({ id });
    } else {
      // Otherwise update the correct flag
      await repo.update(
        { id },
        {
          deletedBySender: message.deletedBySender,
          deletedByRecipient: message.deletedByRecipient,
        },
      );
    }

    return { deleted: true };
  }

  // Function for a user to see everyone he can message, derived from bookings
  async contacts(user: AuthenticatedUser): Promise<ContactOption[]> {
    const options: ContactOption[] = [];

    // Find all the bookings that this user has
    const myBookings = await this.dataSource.getRepository(Booking).find({
      where: { attendeeId: user.id },
      relations: { event: { organizer: true } },
    });
    // The user can send to all the organizers of the events that he is an attendee
    const seenOrganizers = new Set<string>();
    for (const booking of myBookings) {
      const key = `${booking.eventId}:${booking.event.organizerId}`;
      if (seenOrganizers.has(key) || booking.event.organizerId === user.id) continue;
      seenOrganizers.add(key);
      options.push({
        ...this.toParty(booking.event.organizer),
        eventId: booking.eventId,
        eventTitle: booking.event.title,
        relation: 'ORGANIZER',
      });
    }

    // Find all the events that the user has organized
    const myEvents = await this.dataSource
      .getRepository(Event)
      .find({ where: { organizerId: user.id }, select: { id: true, title: true } });

    if (myEvents.length > 0) {
      const bookings = await this.dataSource.getRepository(Booking).find({
        where: { eventId: In(myEvents.map((event) => event.id)) },
        relations: { attendee: true },
      });
      const titles = new Map(myEvents.map((event) => [event.id, event.title]));
      // As an organizer, the user can send to everyone holding a booking on the user's own events
      const seenAttendees = new Set<string>();

      for (const booking of bookings) {
        const key = `${booking.eventId}:${booking.attendeeId}`;
        if (seenAttendees.has(key) || booking.attendeeId === user.id) continue;
        seenAttendees.add(key);
        options.push({
          ...this.toParty(booking.attendee),
          eventId: booking.eventId,
          eventTitle: titles.get(booking.eventId) ?? '',
          relation: 'ATTENDEE',
        });
      }
    }

    return options;
  }
 
  // Helper function to asset a booking relationship, as ne of the two parties 
  // must be the organizer of the event and the other must hold a booking on it
  private async assertBookingRelationship(
    eventId: string,
    user: AuthenticatedUser,
    recipientId: string,
  ): Promise<void> {
    // Find the event id that is the message topic
    const event = await this.dataSource.getRepository(Event).findOne({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found');

    const bookings = this.dataSource.getRepository(Booking);
    const statuses = [BookingStatus.CONFIRMED, BookingStatus.PENDING, BookingStatus.CANCELLED];

    // If the user is the organizer, we assert there exists a valid booking where the recipient is the attendee
    if (event.organizerId === user.id) {
      const attendeeHasBooking = await bookings.exists({
        where: { eventId, attendeeId: recipientId, status: In(statuses) },
      });
      if (!attendeeHasBooking) {
        throw new ForbiddenException('That user has no booking for this event');
      }
      return;
    }

    // If the organizer is the recipient, we asset there exists a valid booking where the user is the attendee
    if (event.organizerId === recipientId) {
      const senderHasBooking = await bookings.exists({
        where: { eventId, attendeeId: user.id, status: In(statuses) },
      });
      if (!senderHasBooking) {
        throw new ForbiddenException(
          'You may contact the organizer only after booking this event',
        );
      }
      return;
    }

    throw new ForbiddenException(
      'Messages are allowed only between the organizer and an attendee of the same event',
    );
  }

  // Helper function to assert that a user cannot send a message to a conversation he is not part of
  private assertParticipant(message: Message, user: AuthenticatedUser): void {
    if (message.senderId !== user.id && message.recipientId !== user.id) {
      throw new ForbiddenException('You are not a participant in this conversation');
    }
  }

  // Helper function to determine if a message is visible to the sender / recipient
  private visibleTo(message: Message, userId: string): boolean {
    if (message.senderId === userId) return !message.deletedBySender;
    if (message.recipientId === userId) return !message.deletedByRecipient;
    return false;
  }

  // Helper function to return a message
  private async findOneRaw(id: string): Promise<MessageView> {
    const message = await this.dataSource
      .getRepository(Message)
      .findOne({ where: { id }, relations: VIEW_RELATIONS });
    if (!message) throw new NotFoundException('Message not found');
    return this.toView(message);
  }

  // Helper function to return profile info of a conversation party
  private toParty(user: User): MessageParty {
    return {
      id: user.id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }

  // Helper function to sanitize a message
  private toView(message: Message): MessageView {
    return {
      id: message.id,
      subject: message.subject,
      body: message.body,
      kind: message.kind,
      eventId: message.eventId,
      eventTitle: message.event ? message.event.title : null,
      parentId: message.parentId,
      sender: this.toParty(message.sender),
      recipient: this.toParty(message.recipient),
      readAt: message.readAt ? message.readAt.toISOString() : null,
      createdAt: message.createdAt.toISOString(),
    };
  }
}