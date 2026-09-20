import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { EventStatus, type TicketTypeView } from '@tedi/shared';
import { TicketType } from './entities/ticket-type.entity';
import { Event } from '../events/entities/event.entity';
import { EventsService } from '../events/events.service';
import { toTicketTypeView } from '../events/event.mapper';
import type { CreateTicketTypeDto, UpdateTicketTypeDto } from './dto/ticket-type.dto';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

@Injectable()
export class TicketTypesService {
  private readonly logger = new Logger(TicketTypesService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly events: EventsService,
  ) {}

  // Function to find all ticket types
  async findAll(eventId: string): Promise<TicketTypeView[]> {
    const rows = await this.dataSource
      .getRepository(TicketType)
      .find({ where: { eventId }, order: { code: 'ASC' } });
    return rows.map(toTicketTypeView);
  }

  // Function to create a ticket type
  async create(
    eventId: string,
    dto: CreateTicketTypeDto,
    user: AuthenticatedUser,
  ): Promise<TicketTypeView> {
    // Check that the user is the organizer of this event
    await this.events.loadOwned(eventId, user);

    // We lock the event row first, to make sure that the capacity check and the write are separable, 
    // and nothing can be done in parallel
    const created = await this.dataSource.transaction(async (manager) => {
      const event = await manager
        .createQueryBuilder(Event, 'event')
        .setLock('pessimistic_write')
        .where('event.id = :eventId', { eventId })
        .getOne();

      if (!event) throw new NotFoundException('Event not found');
      this.assertMutable(event);

      // Check if the ticket type has overallcoated seats
      const allocated = await this.events.allocatedSeats(manager, eventId);
      if (allocated + dto.quantity > event.capacity) {
        throw new ConflictException(
          `Adding ${dto.quantity} tickets would allocate ${allocated + dto.quantity} seats, exceeding the capacity of ${event.capacity}`,
        );
      }

      // Otherwise, we create and save the ticket type
      const ticketType = manager.create(TicketType, {
        code: await this.nextCode(manager, eventId),
        eventId,
        name: dto.name,
        price: dto.price,
        quantity: dto.quantity,
        available: dto.quantity,
      });

      return manager.save(TicketType, ticketType);
    });

    // Return the ticket type sanitized
    this.logger.log(`Ticket type ${created.code} added to event ${eventId}`);
    return toTicketTypeView(created);
  }

  // Function to update a ticket type
  async update(
    eventId: string,
    ticketTypeId: string,
    dto: UpdateTicketTypeDto,
    user: AuthenticatedUser,
  ): Promise<TicketTypeView> {
    // Check that the user is the organizer of this event
    await this.events.loadOwned(eventId, user);

    const updated = await this.dataSource.transaction(async (manager) => {
      const event = await manager
        .createQueryBuilder(Event, 'event')
        .setLock('pessimistic_write')
        .where('event.id = :eventId', { eventId })
        .getOne();

      if (!event) throw new NotFoundException('Event not found');
      this.assertMutable(event);

      const ticketType = await manager
        .createQueryBuilder(TicketType, 'ticketType')
        .setLock('pessimistic_write')
        .where('ticketType.id = :ticketTypeId', { ticketTypeId })
        .getOne();

      // Check that the tyicket type exists for this event
      if (!ticketType || ticketType.eventId !== eventId) {
        throw new NotFoundException('Ticket type not found for this event');
      }

      const sold = ticketType.quantity - ticketType.available;

      // Check that the new quantity is valid
      if (dto.quantity !== undefined && dto.quantity !== ticketType.quantity) {
        if (dto.quantity < sold) {
          throw new ConflictException(
            `Quantity cannot drop below ${sold}, the number already booked for this ticket type`,
          );
        }

        // Check that we dont overallocate seats
        const allocated = await this.events.allocatedSeats(manager, eventId);
        const nextAllocated = allocated - ticketType.quantity + dto.quantity;
        if (nextAllocated > event.capacity) {
          throw new ConflictException(
            `That change would allocate ${nextAllocated} seats, exceeding the capacity of ${event.capacity}`,
          );
        }

        ticketType.quantity = dto.quantity;
        // The available seats is always quantity minus what is already sold
        ticketType.available = dto.quantity - sold;
      }

      if (dto.name !== undefined) ticketType.name = dto.name;
      // Existing bookings keep their snapshotted unitPrice
      if (dto.price !== undefined) ticketType.price = dto.price;

      return manager.save(TicketType, ticketType);
    });

    this.logger.log(`Ticket type ${updated.code} updated on event ${eventId}`);
    return toTicketTypeView(updated);
  }

  // Function to remove a ticket type
  async remove(
    eventId: string,
    ticketTypeId: string,
    user: AuthenticatedUser,
  ): Promise<{ deleted: true }> {
    // Check that the user is the organizer of this event
    await this.events.loadOwned(eventId, user);

    await this.dataSource.transaction(async (manager) => {
      // Check that the ticket type exists for this event
      const ticketType = await manager.findOne(TicketType, { where: { id: ticketTypeId } });
      if (!ticketType || ticketType.eventId !== eventId) {
        throw new NotFoundException('Ticket type not found for this event');
      }

      // Check if there have been bookings for this ticket type, as then we cannot delete it
      if (ticketType.quantity !== ticketType.available) {
        throw new ConflictException(
          'This ticket type has bookings and cannot be deleted. Cancel the event instead.',
        );
      }

      // Check that we have at least one ticket type
      const remaining = await manager.count(TicketType, { where: { eventId } });
      if (remaining <= 1) {
        throw new ConflictException('An event must have at least one ticket type');
      }

      // Delete the ticket type
      await manager.delete(TicketType, { id: ticketTypeId });
    });

    return { deleted: true };
  }

  // Helper function to make sure the event's ticket types can be changed
  private assertMutable(event: Event): void {
    if (event.status === EventStatus.CANCELLED) {
      throw new ConflictException('Ticket types of a cancelled event cannot be changed');
    }
    if (event.status === EventStatus.COMPLETED) {
      throw new ConflictException('Ticket types of a completed event cannot be changed');
    }
  }

  // Helper function to get the next available ticket code for an event based on the highest existing suffix
  private async nextCode(manager: EntityManager, eventId: string): Promise<string> {
    const existing = await manager.find(TicketType, { where: { eventId } });
    const highest = existing.reduce((max, t) => {
      const parsed = Number.parseInt(t.code.replace(/^T/, ''), 10);
      return Number.isNaN(parsed) ? max : Math.max(max, parsed);
    }, 0);
    return `T${highest + 1}`;
  }
}