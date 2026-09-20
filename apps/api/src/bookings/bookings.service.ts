import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import {
  BookingStatus,
  EventStatus,
  InteractionSource,
  UserRole,
  type BookingSummary,
  type OrganizerBooking,
  type Paginated,
} from '@tedi/shared';
import { Booking } from './entities/booking.entity';
import { Event } from '../events/entities/event.entity';
import { TicketType } from '../ticket-types/entities/ticket-type.entity';
import { Interaction } from '../recommendations/entities/interaction.entity';
import { CodeGeneratorService } from '../common/services/code-generator.service';
import { paginate } from '../common/dto/pagination.dto';
import type { CreateBookingDto } from './dto/create-booking.dto';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// Implicit rating assigned to a booking when training the recommender
const BOOKING_RATING = 5;

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly codes: CodeGeneratorService,
  ) {}

  // Function to create a booking
  async create(
    eventId: string,
    dto: CreateBookingDto,
    user: AuthenticatedUser,
  ): Promise<BookingSummary> {
    return this.dataSource.transaction(async (manager: EntityManager) => {
      // We lock the event row to avoid 2 users booking at the same time
      const event = await manager
        .createQueryBuilder(Event, 'event')
        .setLock('pessimistic_write')
        .where('event.id = :eventId', { eventId })
        .getOne();

      if (!event) {
        throw new NotFoundException('Event not found');
      }

      // Check that the event is not canceled, is published, has not started and we are not the organizer
      if (event.status === EventStatus.CANCELLED) {
        throw new ConflictException('This event has been cancelled — no new bookings are accepted');
      }
      if (event.status !== EventStatus.PUBLISHED) {
        throw new ConflictException('This event is not open for bookings');
      }
      if (event.startDateTime.getTime() <= Date.now()) {
        throw new ConflictException('This event has already started');
      }
      if (event.organizerId === user.id) {
        throw new ForbiddenException('Organizers cannot book their own event');
      }

      // We lock the ticket type row so that 2 users cannot book the same tickets and overbook
      const ticketType = await manager
        .createQueryBuilder(TicketType, 'ticketType')
        .setLock('pessimistic_write')
        .where('ticketType.id = :id', { id: dto.ticketTypeId })
        .getOne();

      if (!ticketType) {
        throw new NotFoundException('Ticket type not found');
      }
      if (ticketType.eventId !== event.id) {
        throw new BadRequestException('That ticket type does not belong to this event');
      }

      // Check if there are available tickets
      if (ticketType.available < dto.numberOfTickets) {
        throw new ConflictException(
          `Only ${ticketType.available} ticket(s) remain for "${ticketType.name}"`,
        );
      }
      // Check we are not overbboking
      if (event.reservedSeats + dto.numberOfTickets > event.capacity) {
        throw new ConflictException('This booking would exceed the total capacity of the event');
      }

      // Apply the reservation atomically while we still hold the lock
      await manager.decrement(
        TicketType,
        { id: ticketType.id },
        'available',
        dto.numberOfTickets,
      );
      await manager.increment(Event, { id: event.id }, 'reservedSeats', dto.numberOfTickets);

      // Calculate the price based on the ticket type and unit price
      const unitPrice = Number(ticketType.price);
      const totalCost = Number((unitPrice * dto.numberOfTickets).toFixed(2));

      const booking = manager.create(Booking, {
        code: await this.codes.nextBookingCode(manager),
        eventId: event.id,
        attendeeId: user.id,
        ticketTypeId: ticketType.id,
        numberOfTickets: dto.numberOfTickets,
        unitPrice,
        totalCost,
        status: BookingStatus.CONFIRMED,
        bookedAt: new Date(),
      });
      const saved = await manager.save(Booking, booking);

      // Feed the training recommendation model
      await this.recordBookingInteraction(manager, user.id, event.id);

      this.logger.log(
        `Booking ${saved.code}: ${dto.numberOfTickets} x ${ticketType.name} on event ${event.code}`,
      );

      return this.toSummary(saved, event, ticketType);
    });
  }


  // Function to record and feed the model with a booking
  private async recordBookingInteraction(
    manager: EntityManager,
    userId: string,
    eventId: string,
  ): Promise<void> {
    // Check if the same user already has a booking for the same event
    const existing = await manager.findOne(Interaction, {
      where: { userId, eventId, source: InteractionSource.BOOKING },
    });

    // If found, we update the occuredAt row instead of adding a duplicate interaction
    // so that we do not skew the matrix
    if (existing) {
      existing.occurredAt = new Date();
      await manager.save(Interaction, existing);
      return;
    }

    // Otherwise, we save the interaction
    await manager.save(
      Interaction,
      manager.create(Interaction, {
        userId,
        eventId,
        source: InteractionSource.BOOKING,
        rating: BOOKING_RATING,
        occurredAt: new Date(),
      }),
    );
  }

  // Function for a user to view his booking history
  async findMine(userId: string, page: number, limit: number): Promise<Paginated<BookingSummary>> {
    const [rows, total] = await this.dataSource.getRepository(Booking).findAndCount({
      where: { attendeeId: userId },
      relations: { event: true, ticketType: true },
      order: { bookedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    // Return the information paginated and sanitized
    return paginate(
      rows.map((booking) => this.toSummary(booking, booking.event, booking.ticketType)),
      total,
      page,
      limit,
    );
  }

  // Function for an organizer to view the event's bookings
  async findForEvent(
    eventId: string,
    user: AuthenticatedUser,
    page: number,
    limit: number,
  ): Promise<Paginated<OrganizerBooking>> {
    // Get the event id
    const event = await this.dataSource.getRepository(Event).findOne({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    // Check if the user calling the endpoint is the rganizer or an admin
    if (event.organizerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You are not the organizer of this event');
    }

    // Get the bookings associated with this event
    const [rows, total] = await this.dataSource.getRepository(Booking).findAndCount({
      where: { eventId },
      relations: { attendee: true, ticketType: true, event: true },
      order: { bookedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    // Attach the OrganizerBooking fields and return them paginated and sanitized
    const items: OrganizerBooking[] = rows.map((booking) => ({
      ...this.toSummary(booking, booking.event, booking.ticketType),
      attendee: {
        id: booking.attendee.id,
        username: booking.attendee.username,
        firstName: booking.attendee.firstName,
        lastName: booking.attendee.lastName,
        email: booking.attendee.email,
      },
    }));

    return paginate(items, total, page, limit);
  }

  // Function for an attendee, an organizer or an admin to view the booking
  async findOne(id: string, user: AuthenticatedUser): Promise<BookingSummary> {
    // Get the booking
    const booking = await this.dataSource.getRepository(Booking).findOne({
      where: { id },
      relations: { event: true, ticketType: true },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Check if we are the attendee, or the organizer or an admin
    const permitted =
      booking.attendeeId === user.id ||
      booking.event.organizerId === user.id ||
      user.role === UserRole.ADMIN;

    if (!permitted) {
      throw new ForbiddenException('You do not have access to this booking');
    }

    // Return the booking sanitized
    return this.toSummary(booking, booking.event, booking.ticketType);
  }

  // Function to cancel an event
  async cancelAllForEvent(manager: EntityManager, eventId: string): Promise<string[]> {
    // Get the bookings associated with the event
    const bookings = await manager.find(Booking, {
      where: { eventId, status: In([BookingStatus.CONFIRMED, BookingStatus.PENDING]) },
    });

    if (bookings.length === 0) return [];

    // Update all the bookings for this event with status canceled and the time of cancellation
    const now = new Date();
    await manager.update(
      Booking,
      { id: In(bookings.map((b) => b.id)) },
      { status: BookingStatus.CANCELLED, cancelledAt: now },
    );

    // Release the seats booked so the counters are correct for the dead event
    for (const booking of bookings) {
      await manager.increment(
        TicketType,
        { id: booking.ticketTypeId },
        'available',
        booking.numberOfTickets,
      );
      await manager.decrement(Event, { id: eventId }, 'reservedSeats', booking.numberOfTickets);
    }

    // Return the attendee ids so that the organizer can message them regarding the cancellation
    return [...new Set(bookings.map((booking) => booking.attendeeId))];
  }

  // Function to sanitize and display correctly a booking of an event with a ticket type
  private toSummary(booking: Booking, event: Event, ticketType: TicketType): BookingSummary {
    return {
      id: booking.id,
      code: booking.code,
      eventId: event.id,
      eventTitle: event.title,
      eventStartDateTime: event.startDateTime.toISOString(),
      ticketTypeId: ticketType.id,
      ticketTypeName: ticketType.name,
      numberOfTickets: booking.numberOfTickets,
      unitPrice: Number(booking.unitPrice),
      totalCost: Number(booking.totalCost),
      status: booking.status,
      bookedAt: booking.bookedAt.toISOString(),
    };
  }
}