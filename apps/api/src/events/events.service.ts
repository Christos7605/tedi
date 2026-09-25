import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  EventStatus,
  UserRole,
  type EventDetail,
  type EventSummary,
  type Paginated,
} from '@tedi/shared';
import { Event } from './entities/event.entity';
import { TicketType } from '../ticket-types/entities/ticket-type.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingsService } from '../bookings/bookings.service';
import { CategoriesService } from './categories.service';
import { CodeGeneratorService } from '../common/services/code-generator.service';
import { paginate } from '../common/dto/pagination.dto';
import { toEventDetail, toEventSummary } from './event.mapper';
import type { CreateEventDto } from './dto/create-event.dto';
import type { UpdateEventDto } from './dto/update-event.dto';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// Relations needed to build a full EventDetail response
const DETAIL_RELATIONS = {
  categories: true,
  ticketTypes: true,
  photos: true,
  organizer: true,
} as const;

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Event) private readonly events: Repository<Event>,
    private readonly categories: CategoriesService,
    private readonly bookings: BookingsService,
    private readonly codes: CodeGeneratorService,
  ) {}

  // Function for a user to create an event and its ticket types
  async create(dto: CreateEventDto, user: AuthenticatedUser): Promise<EventDetail> {
    // Make sure the dates and geolocation are valid
    this.assertSchedule(new Date(dto.startDateTime), new Date(dto.endDateTime));
    this.assertGeoPair(dto.latitude, dto.longitude);

    // Check if the ticket quantities exceed the total capacity
    const allocated = dto.ticketTypes.reduce((sum, t) => sum + t.quantity, 0);
    if (allocated > dto.capacity) {
      throw new BadRequestException(
        `Ticket quantities total ${allocated}, which exceeds the capacity of ${dto.capacity}`,
      );
    }

    // Resolve the valid categories and reject any that do not exist
    const categories = await this.categories.resolve(dto.categoryIds);

    // Create and save the event with status as draft
    const id = await this.dataSource.transaction(async (manager) => {
      const event = manager.create(Event, {
        code: await this.codes.nextEventCode(manager),
        title: dto.title,
        eventType: dto.eventType,
        venue: dto.venue,
        address: dto.address,
        city: dto.city,
        country: dto.country,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        startDateTime: new Date(dto.startDateTime),
        endDateTime: new Date(dto.endDateTime),
        capacity: dto.capacity,
        reservedSeats: 0,
        description: dto.description,
        status: EventStatus.DRAFT,
        organizerId: user.id,
        categories,
      });

      const saved = await manager.save(Event, event);

      // We save the ticket types, which start equal to quantity
      const ticketTypes = dto.ticketTypes.map((input, index) =>
        manager.create(TicketType, {
          code: this.codes.nextTicketTypeCode(index),
          eventId: saved.id,
          name: input.name,
          price: input.price,
          quantity: input.quantity,
          available: input.quantity,
        }),
      );
      await manager.save(TicketType, ticketTypes);

      return saved.id;
    });

    this.logger.log(`Event created: ${id} by ${user.username}`);
    return this.findOneDetail(id);
  }

  // Function for an organizer to view his own events
  async findMine(
    user: AuthenticatedUser,
    page: number,
    limit: number,
    status?: EventStatus,
  ): Promise<Paginated<EventSummary>> {
    // Find the event of this organizer and join them with the categories, photos and ticket types
    const qb = this.events
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.categories', 'category')
      .leftJoinAndSelect('event.ticketTypes', 'ticketType')
      .leftJoinAndSelect('event.photos', 'photo')
      .where('event.organizerId = :organizerId', { organizerId: user.id });

    // Check if event status was given
    if (status) {
      qb.andWhere('event.status = :status', { status });
    }

    // Take the event rows and return them paginated
    const [rows, total] = await qb
      .orderBy('event.startDateTime', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(rows.map(toEventSummary), total, page, limit);
  }

  // Function to find the details of an event
  async findOneDetail(id: string): Promise<EventDetail> {
    const event = await this.events.findOne({ where: { id }, relations: DETAIL_RELATIONS });
    if (!event) throw new NotFoundException('Event not found');

    const bookingCount = await this.dataSource
      .getRepository(Booking)
      .count({ where: { eventId: id } });

    // Return the event details and booking count for this event
    return toEventDetail(event, bookingCount);
  }

  // Function for an organizer to update an event 
  async update(id: string, dto: UpdateEventDto, user: AuthenticatedUser): Promise<EventDetail> {
    // Check if we are the organizer of the event
    const event = await this.loadOwned(id, user);

    // Check if the event is cancelled or completed
    if (event.status === EventStatus.CANCELLED) {
      throw new ConflictException('A cancelled event cannot be modified');
    }
    if (event.status === EventStatus.COMPLETED) {
      throw new ConflictException('A completed event cannot be modified');
    }

    // Check if the new start and end time are valid
    const start = dto.startDateTime ? new Date(dto.startDateTime) : event.startDateTime;
    const end = dto.endDateTime ? new Date(dto.endDateTime) : event.endDateTime;
    this.assertSchedule(start, end, event.status === EventStatus.DRAFT);

    // Capacity may not drop below what is already allocated to ticket types
    if (dto.capacity !== undefined && dto.capacity < event.capacity) {
      const allocated = await this.allocatedSeats(this.dataSource.manager, id);
      if (dto.capacity < allocated) {
        throw new ConflictException(
          `Capacity cannot drop below ${allocated}, the number of seats already allocated to ticket types`,
        );
      }
      if (dto.capacity < event.reservedSeats) {
        throw new ConflictException(
          `Capacity cannot drop below ${event.reservedSeats}, the number of seats already booked`,
        );
      }
    }

    // Check if the new geolocation coordinates are provided
    if (dto.latitude !== undefined || dto.longitude !== undefined) {
      const nextLat = dto.latitude === undefined ? event.latitude : dto.latitude;
      const nextLng = dto.longitude === undefined ? event.longitude : dto.longitude;
      this.assertGeoPair(nextLat ?? undefined, nextLng ?? undefined);
      event.latitude = nextLat;
      event.longitude = nextLng;
    }

    // If new categories were provided, resolve them
    if (dto.categoryIds) {
      event.categories = await this.categories.resolve(dto.categoryIds);
    }

    // We assign only the scalar fields that were actually supplied
    const scalars = [
      'title',
      'eventType',
      'venue',
      'address',
      'city',
      'country',
      'description',
    ] as const;
    for (const key of scalars) {
      if (dto[key] !== undefined) {
        event[key] = dto[key] as string;
      }
    }
    if (dto.startDateTime !== undefined) event.startDateTime = start;
    if (dto.endDateTime !== undefined) event.endDateTime = end;
    if (dto.capacity !== undefined) event.capacity = dto.capacity;

    // Save the event and return its details
    await this.events.save(event);
    this.logger.log(`Event updated: ${event.code}`);
    return this.findOneDetail(id);
  }

  // Function for an organizer to publish his event
  async publish(id: string, user: AuthenticatedUser): Promise<EventDetail> {
    // Check if the user is the organizer
    const event = await this.loadOwned(id, user);

    // Check if the event is draft, thus can be published and the event has not started
    if (event.status !== EventStatus.DRAFT) {
      throw new ConflictException('Only a draft event can be published');
    }
    if (event.startDateTime.getTime() <= Date.now()) {
      throw new ConflictException('The event cannot be published after its start time');
    }

    // Check if the event has at least any ticket type before publishing
    const ticketTypeCount = await this.dataSource
      .getRepository(TicketType)
      .count({ where: { eventId: id } });
    if (ticketTypeCount === 0) {
      throw new ConflictException('Define at least one ticket type before publishing');
    }

    // Mark the event as published, save the published time and save the event to the db
    event.status = EventStatus.PUBLISHED;
    event.publishedAt = new Date();
    await this.events.save(event);

    this.logger.log(`Event published: ${event.code}`);
    // Return the details of the published event
    return this.findOneDetail(id);
  }

  // Function for an organizer to cancel an event
  async cancel(
    id: string,
    reason: string,
    user: AuthenticatedUser,
  ): Promise<{ event: EventDetail; notifiedAttendeeIds: string[] }> {
    // Check if the user is the organizer
    const event = await this.loadOwned(id, user);

    // Check if the event is published, otherwise it cannot be cancelled
    if (event.status !== EventStatus.PUBLISHED) {
      throw new ConflictException('Only a published event can be cancelled');
    }

    const notifiedAttendeeIds = await this.dataSource.transaction(async (manager) => {
      // Find the attendees affected by the cancellation
      const attendeeIds = await this.bookings.cancelAllForEvent(manager, id);

      // Update the event status as cancelled
      await manager.update(
        Event,
        { id },
        {
          status: EventStatus.CANCELLED,
          cancelledAt: new Date(),
          cancellationReason: reason,
        },
      );

      return attendeeIds;
    });

    this.logger.log(
      `Event cancelled: ${event.code} - ${notifiedAttendeeIds.length} attendee(s) affected`,
    );
    // Return the event details as well as the attendees affected by it
    return { event: await this.findOneDetail(id), notifiedAttendeeIds };
  }

  // Function for an organizer to delete an event
  async remove(id: string, user: AuthenticatedUser): Promise<{ deleted: true }> {
    // Check if the user is the organizer
    const event = await this.loadOwned(id, user);

    // Check if any booking was made for this event
    const bookingCount = await this.dataSource
      .getRepository(Booking)
      .count({ where: { eventId: id } });

      // If yes, the event cannot be deleted
    if (bookingCount > 0) {
      throw new ConflictException(
        'This event has bookings and can no longer be deleted. Cancel it instead.',
      );
    }
    // If the event is already cancelled or completed, it cannot be deleted as it is preserved
    if (event.status === EventStatus.CANCELLED || event.status === EventStatus.COMPLETED) {
      throw new ConflictException('A cancelled or completed event is kept for the record');
    }

    // Delete the event as the ticket types and photos cascade
    await this.events.delete({ id });
    this.logger.log(`Event deleted: ${event.code}`);
    return { deleted: true };
  }

  // Function to check if a user is the organizer of an event
  async loadOwned(id: string, user: AuthenticatedUser): Promise<Event> {
    // Find the event
    const event = await this.events.findOne({ where: { id } });
    if (!event) throw new NotFoundException('Event not found');

    // Check if the user accessing it is the organizer or an admin
    if (event.organizerId !== user.id && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('You are not the organizer of this event');
    }
    return event;
  }

  // Function to check for the number of allocated seats for an event
  async allocatedSeats(manager: EntityManager, eventId: string): Promise<number> {
    const row = await manager
      .createQueryBuilder(TicketType, 'ticketType')
      .select('COALESCE(SUM(ticketType.quantity), 0)', 'total')
      .where('ticketType.eventId = :eventId', { eventId })
      .getRawOne<{ total: string }>();

    return Number(row?.total ?? 0);
  }

  // Function to check if the schedule dates are correct
  private assertSchedule(start: Date, end: Date, requireFuture = true): void {
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid start or end date');
    }
    if (end <= start) {
      throw new BadRequestException('The end time must be after the start time');
    }
    if (requireFuture && start.getTime() <= Date.now()) {
      throw new BadRequestException('The start time must be in the future');
    }
  }

  // Make sure both the latitude and longtitude are present
  private assertGeoPair(latitude?: number, longitude?: number): void {
    if ((latitude === undefined) !== (longitude === undefined)) {
      throw new BadRequestException('Latitude and longitude must be provided together');
    }
  }
}