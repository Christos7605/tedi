import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type FindOptionsWhere } from 'typeorm';
import { create } from 'xmlbuilder2';
import { Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import type {
  BookingJson,
  EventJson,
  EventsExportJson,
  TicketTypeJson,
} from '@tedi/shared';
import { Event } from '../events/entities/event.entity';
import type { ExportQueryDto } from './dto/export-query.dto';

@Injectable()
export class ExportService {
  private readonly logger = new Logger(ExportService.name);

  constructor(@InjectRepository(Event) private readonly events: Repository<Event>) {}

  // Function to load the data of an event
  private async load(query: ExportQueryDto): Promise<Event[]> {
    // We start with empty where clause
    const where: FindOptionsWhere<Event> = {};

    // If the status or organizer were provided, we add them
    if (query.status) where.status = query.status;
    if (query.organizerId) where.organizerId = query.organizerId;

    // If start time or end time are provided, we add them
    if (query.from && query.to) {
      where.startDateTime = Between(new Date(query.from), new Date(query.to));
    } else if (query.from) {
      where.startDateTime = MoreThanOrEqual(new Date(query.from));
    } else if (query.to) {
      where.startDateTime = LessThanOrEqual(new Date(query.to));
    }

    // We return the filtered events
    return this.events.find({
      where,
      relations: {
        categories: true,
        ticketTypes: true,
        bookings: { attendee: true, ticketType: true },
        organizer: true,
        photos: true,
      },
      order: { code: 'ASC' },
    });
  }

  // Function to convert the events to xml file format
  async toXml(query: ExportQueryDto): Promise<string> {
    // We load the events
    const events = await this.load(query);

    // Create the doc
    const doc = create({ version: '1.0', encoding: 'UTF-8' })
      .dtd({ name: 'Events', sysID: 'events.dtd' })
      .ele('Events');

    for (const event of events) {
      // EventID is an attribute on Event, not a child element
      const node = doc.ele('Event', { EventID: event.code });

      node.ele('Title').txt(event.title);

      // We add Category plus one element per category, all before EventType
      for (const category of this.sortedCategories(event)) {
        node.ele('Category').txt(category);
      }

      node.ele('EventType').txt(event.eventType);
      node.ele('Venue').txt(event.venue);
      node.ele('Address').txt(event.address);
      node.ele('City').txt(event.city);
      node.ele('Country').txt(event.country);

      // If geolocation is provided, we add it, otherwise as an empty element
      if (event.latitude !== null && event.longitude !== null) {
        node.ele('GeoLocation', {
          Latitude: String(Number(event.latitude)),
          Longitude: String(Number(event.longitude)),
        });
      }

      node.ele('StartDateTime').txt(this.dtdDateTime(event.startDateTime));
      node.ele('EndDateTime').txt(this.dtdDateTime(event.endDateTime));
      node.ele('Capacity').txt(String(event.capacity));

      // Then we add the TicketTypes(TicketType+)
      const ticketTypes = node.ele('TicketTypes');
      for (const ticketType of this.sortedTicketTypes(event)) {
        const ttNode = ticketTypes.ele('TicketType', { TicketTypeID: ticketType.code });
        ttNode.ele('Name').txt(ticketType.name);
        ttNode.ele('Price').txt(this.money(ticketType.price));
        ttNode.ele('Quantity').txt(String(ticketType.quantity));
        ttNode.ele('Available').txt(String(ticketType.available));
      }

      // Then we add the Bookings(Booking*) which are required even when empty
      const bookings = node.ele('Bookings');
      for (const booking of this.sortedBookings(event)) {
        const bNode = bookings.ele('Booking', { BookingID: booking.code });
        // The sample XML uses a username ("maria21"), not a surrogate key.
        bNode.ele('Attendee', { UserID: booking.attendee.username });
        bNode.ele('Time').txt(this.dtdDateTime(booking.bookedAt));
        bNode.ele('TicketTypeRef').txt(booking.ticketType.code);
        bNode.ele('NumberOfTickets').txt(String(booking.numberOfTickets));
        bNode.ele('TotalCost').txt(this.money(booking.totalCost));
        bNode.ele('BookingStatus').txt(booking.status);
      }

      node.ele('Organizer', { UserID: event.organizer.username });
      node.ele('Status').txt(event.status);
      node.ele('Description').txt(event.description);

      // If the events has no photos, we omit the media node
      const photos = this.sortedPhotos(event);
      if (photos.length > 0) {
        const media = node.ele('Media');
        for (const filename of photos) {
          media.ele('Photo').txt(filename);
        }
      }
    }

    this.logger.log(`Exported ${events.length} event(s) as XML`);
    return doc.end({ prettyPrint: true });
  }

  // Function to convert the events to JSON file format
  async toJson(query: ExportQueryDto): Promise<EventsExportJson> {
    const events = await this.load(query);

    const mapped: EventJson[] = events.map((event) => {
      const ticketTypes: TicketTypeJson[] = this.sortedTicketTypes(event).map((ticketType) => ({
        TicketTypeID: ticketType.code,
        Name: ticketType.name,
        Price: this.money(ticketType.price),
        Quantity: String(ticketType.quantity),
        Available: String(ticketType.available),
      }));

      const bookings: BookingJson[] = this.sortedBookings(event).map((booking) => ({
        BookingID: booking.code,
        Attendee: { UserID: booking.attendee.username },
        Time: this.dtdDateTime(booking.bookedAt),
        TicketTypeRef: booking.ticketType.code,
        NumberOfTickets: String(booking.numberOfTickets),
        TotalCost: this.money(booking.totalCost),
        BookingStatus: booking.status,
      }));

      const json: EventJson = {
        EventID: event.code,
        Title: event.title,
        Category: this.sortedCategories(event),
        EventType: event.eventType,
        Venue: event.venue,
        Address: event.address,
        City: event.city,
        Country: event.country,
        StartDateTime: this.dtdDateTime(event.startDateTime),
        EndDateTime: this.dtdDateTime(event.endDateTime),
        Capacity: String(event.capacity),
        TicketTypes: { TicketType: ticketTypes },
        Bookings: { Booking: bookings },
        Organizer: { UserID: event.organizer.username },
        Status: event.status,
        Description: event.description,
      };

      if (event.latitude !== null && event.longitude !== null) {
        json.GeoLocation = {
          Latitude: String(Number(event.latitude)),
          Longitude: String(Number(event.longitude)),
        };
      }

      const photos = this.sortedPhotos(event);
      if (photos.length > 0) {
        json.Media = { Photo: photos };
      }

      return json;
    });

    this.logger.log(`Exported ${mapped.length} event(s) as JSON`);
    return { Events: { Event: mapped } };
  }

  // Helper function to format the DTD date time
  private dtdDateTime(value: Date): string {
    return value.toISOString().slice(0, 19);
  }

  // Helper function to have the prices with fixed point accuracy
  private money(value: number | string): string {
    return Number(value).toFixed(2);
  }

  // Helper functions to sort the categories, ticket types, bookings and photos of an event
  private sortedCategories(event: Event): string[] {
    return (event.categories ?? [])
      .map((category) => category.name)
      .sort((a, b) => a.localeCompare(b));
  }

  private sortedTicketTypes(event: Event) {
    return (event.ticketTypes ?? []).slice().sort((a, b) => a.code.localeCompare(b.code));
  }

  private sortedBookings(event: Event) {
    return (event.bookings ?? [])
      .slice()
      .sort((a, b) => a.bookedAt.getTime() - b.bookedAt.getTime());
  }

  private sortedPhotos(event: Event): string[] {
    return (event.photos ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((photo) => photo.filename);
  }
}