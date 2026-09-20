// apps/api/src/database/seeds/demo-seed.ts
import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import {
  BookingStatus,
  EventStatus,
  InteractionSource,
  MessageKind,
  UserRole,
  UserStatus,
} from '@tedi/shared';
import { AppDataSource } from '../data-source';
import { User } from '../../users/entities/user.entity';
import { Event } from '../../events/entities/event.entity';
import { Category } from '../../events/entities/category.entity';
import { EventView } from '../../events/entities/event-view.entity';
import { TicketType } from '../../ticket-types/entities/ticket-type.entity';
import { Booking } from '../../bookings/entities/booking.entity';
import { Message } from '../../messages/entities/message.entity';
import { Interaction } from '../../recommendations/entities/interaction.entity';

/**
 * Wipes the application data and repopulates it with a realistic demonstration
 * dataset, so the project can be handed to someone else in a usable state.
 *
 * The ADMINISTRATOR IS PRESERVED. Everything else — users, events, ticket
 * types, bookings, photos, messages, interactions and trained models — is
 * removed and rebuilt.
 *
 *   npm run seed:demo -w apps/api
 *
 * Safe to run repeatedly. The schema itself is untouched; only rows are
 * replaced, so no migration is needed afterwards.
 */

const PASSWORD = 'Passw0rd!';
const RATING_VIEW = 2;
const RATING_BOOKING = 5;

/** Days from now, so the demo data is always in the future. */
const day = (offset: number, hour = 20, minute = 0): Date => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  date.setHours(hour, minute, 0, 0);
  return date;
};

interface PersonSpec {
  username: string;
  firstName: string;
  lastName: string;
  city: string;
  taxId: string;
  phone: string;
  address: string;
  lat: number;
  lng: number;
}

const PEOPLE: PersonSpec[] = [
  { username: 'eleni.markou',  firstName: 'Eleni',    lastName: 'Markou',      city: 'Athens',       taxId: '100000011', phone: '2101000011', address: 'Ermou 45',        lat: 37.9757, lng: 23.7266 },
  { username: 'nikos.vlachos', firstName: 'Nikos',    lastName: 'Vlachos',     city: 'Athens',       taxId: '100000022', phone: '2101000022', address: 'Patision 120',    lat: 37.9998, lng: 23.7330 },
  { username: 'sofia.dimou',   firstName: 'Sofia',    lastName: 'Dimou',       city: 'Thessaloniki', taxId: '100000033', phone: '2311000033', address: 'Tsimiski 78',     lat: 40.6330, lng: 22.9420 },
  { username: 'giorgos.petrou',firstName: 'Giorgos',  lastName: 'Petrou',      city: 'Patras',       taxId: '100000044', phone: '2610000044', address: 'Riga Feraiou 22', lat: 38.2466, lng: 21.7346 },
  { username: 'maria.kosta',   firstName: 'Maria',    lastName: 'Kosta',       city: 'Athens',       taxId: '100000055', phone: '2101000055', address: 'Solonos 14',      lat: 37.9800, lng: 23.7350 },
  { username: 'thanos.rigas',  firstName: 'Thanos',   lastName: 'Rigas',       city: 'Heraklion',    taxId: '100000066', phone: '2810000066', address: 'Dikaiosynis 9',   lat: 35.3387, lng: 25.1442 },
];

interface TicketSpec { name: string; price: number; quantity: number }

interface EventSpec {
  organizer: string;
  title: string;
  categories: string[];
  eventType: string;
  venue: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  startsIn: number;
  hour: number;
  durationHours: number;
  capacity: number;
  description: string;
  tickets: TicketSpec[];
  status: EventStatus;
  cancellationReason?: string;
}

const EVENTS: EventSpec[] = [
  {
    organizer: 'eleni.markou',
    title: 'Athens Jazz Nights: The Quartet Sessions',
    categories: ['music', 'live-performance'],
    eventType: 'Concert',
    venue: 'Half Note Jazz Club', address: 'Trivonianou 17', city: 'Athens',
    lat: 37.9645, lng: 23.7290,
    startsIn: 12, hour: 21, durationHours: 3, capacity: 180,
    description:
      'Four nights of modern jazz with a resident quartet and a different guest soloist each evening. Doors open at 20:00; the first set begins at 21:00 sharp.',
    tickets: [
      { name: 'Early Bird', price: 16, quantity: 60 },
      { name: 'Standard', price: 24, quantity: 90 },
      { name: 'Table Seating', price: 38, quantity: 30 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'eleni.markou',
    title: 'Baroque by Candlelight',
    categories: ['music'],
    eventType: 'Concert',
    venue: 'Megaron Recital Hall', address: 'Vasilissis Sofias 115', city: 'Athens',
    lat: 37.9797, lng: 23.7516,
    startsIn: 26, hour: 20, durationHours: 2, capacity: 220,
    description:
      'Vivaldi, Corelli and Handel performed on period instruments, lit entirely by candlelight. A programme of roughly ninety minutes with one interval.',
    tickets: [
      { name: 'Balcony', price: 18, quantity: 80 },
      { name: 'Stalls', price: 32, quantity: 120 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'nikos.vlachos',
    title: 'Modern Web Architecture — Full Day Workshop',
    categories: ['technology', 'workshop', 'education'],
    eventType: 'Workshop',
    venue: 'Impact Hub Athens', address: 'Karaiskaki 28', city: 'Athens',
    lat: 37.9784, lng: 23.7245,
    startsIn: 19, hour: 9, durationHours: 8, capacity: 60,
    description:
      'A hands-on day covering API design, authentication, caching and deployment. Bring a laptop. Lunch and coffee are included in the ticket price.',
    tickets: [
      { name: 'Student', price: 25, quantity: 20 },
      { name: 'Professional', price: 85, quantity: 40 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'nikos.vlachos',
    title: 'Open Data Conference 2026',
    categories: ['conference', 'technology'],
    eventType: 'Conference',
    venue: 'Technopolis City of Athens', address: 'Pireos 100', city: 'Athens',
    lat: 37.9784, lng: 23.7107,
    startsIn: 45, hour: 10, durationHours: 9, capacity: 400,
    description:
      'Two tracks across a single day: open government data in the morning, civic technology in the afternoon. Talks are in Greek and English.',
    tickets: [
      { name: 'Community', price: 0, quantity: 150 },
      { name: 'Standard', price: 45, quantity: 200 },
      { name: 'Supporter', price: 120, quantity: 50 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'sofia.dimou',
    title: 'Thessaloniki Street Food Festival',
    categories: ['gastronomy', 'festival'],
    eventType: 'Festival',
    venue: 'Aristotelous Square', address: 'Aristotelous Square', city: 'Thessaloniki',
    lat: 40.6326, lng: 22.9408,
    startsIn: 30, hour: 12, durationHours: 10, capacity: 1200,
    description:
      'Thirty kitchens from across northern Greece, a natural wine bar and live music until midnight. Entry includes three tasting tokens.',
    tickets: [
      { name: 'Entry', price: 6, quantity: 900 },
      { name: 'Entry + Tasting Pass', price: 22, quantity: 300 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'sofia.dimou',
    title: 'Contemporary Dance: Fragments',
    categories: ['dance', 'theatre', 'live-performance'],
    eventType: 'Theatre',
    venue: 'Moni Lazariston', address: 'Kolokotroni 25-27', city: 'Thessaloniki',
    lat: 40.6533, lng: 22.9270,
    startsIn: 38, hour: 21, durationHours: 2, capacity: 250,
    description:
      'A sixty-minute piece for six dancers exploring memory and repetition, followed by an open discussion with the choreographer.',
    tickets: [
      { name: 'Standard', price: 15, quantity: 200 },
      { name: 'Concession', price: 9, quantity: 50 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'giorgos.petrou',
    title: 'Patras Carnival Photography Walk',
    categories: ['workshop', 'exhibition'],
    eventType: 'Workshop',
    venue: 'Plateia Georgiou', address: 'Plateia Georgiou A', city: 'Patras',
    lat: 38.2466, lng: 21.7346,
    startsIn: 22, hour: 16, durationHours: 4, capacity: 30,
    description:
      'A guided walk through the carnival with a working photojournalist, followed by an editing session. Any camera is fine, including a phone.',
    tickets: [{ name: 'Participation', price: 30, quantity: 30 }],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'giorgos.petrou',
    title: 'Coastal Trail Run — 12km',
    categories: ['sports'],
    eventType: 'Sports',
    venue: 'Rio Beachfront', address: 'Akti Dymaion', city: 'Patras',
    lat: 38.3040, lng: 21.7780,
    startsIn: 55, hour: 8, durationHours: 4, capacity: 300,
    description:
      'A 12km coastal course with 180m of elevation. Chip timing, two water stations and a finish-line breakfast.',
    tickets: [
      { name: 'Early Entry', price: 12, quantity: 120 },
      { name: 'Standard Entry', price: 18, quantity: 180 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'thanos.rigas',
    title: 'Cretan Wine Harvest Weekend',
    categories: ['gastronomy', 'festival'],
    eventType: 'Festival',
    venue: 'Peza Winery', address: 'Peza Village', city: 'Heraklion',
    lat: 35.2380, lng: 25.1820,
    startsIn: 41, hour: 11, durationHours: 8, capacity: 150,
    description:
      'Join the harvest, then taste across four estates with a guided flight. Transport from Heraklion port is included.',
    tickets: [
      { name: 'Day Pass', price: 35, quantity: 100 },
      { name: 'Day Pass + Dinner', price: 60, quantity: 50 },
    ],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'thanos.rigas',
    title: 'Minoan Archaeology Evening Lecture',
    categories: ['education', 'seminar'],
    eventType: 'Seminar',
    venue: 'Heraklion Archaeological Museum', address: 'Xanthoudidou 2', city: 'Heraklion',
    lat: 35.3400, lng: 25.1360,
    startsIn: 16, hour: 19, durationHours: 2, capacity: 90,
    description:
      'New findings from the Knossos excavations, presented by the site directors. The lecture is followed by a short guided visit to the gallery.',
    tickets: [{ name: 'Admission', price: 8, quantity: 90 }],
    status: EventStatus.PUBLISHED,
  },
  {
    organizer: 'eleni.markou',
    title: 'Late Night Electronic Session',
    categories: ['music'],
    eventType: 'Concert',
    venue: 'Six d.o.g.s', address: 'Avramiotou 6-8', city: 'Athens',
    lat: 37.9790, lng: 23.7280,
    startsIn: 9, hour: 23, durationHours: 5, capacity: 200,
    description:
      'A draft listing, kept unpublished so the management screens can be demonstrated on a real draft event.',
    tickets: [{ name: 'Standard', price: 14, quantity: 200 }],
    status: EventStatus.DRAFT,
  },
  {
    organizer: 'nikos.vlachos',
    title: 'Rooftop Cinema: Silent Film with Live Score',
    categories: ['cinema', 'live-performance'],
    eventType: 'Screening',
    venue: 'Cine Thision', address: 'Apostolou Pavlou 7', city: 'Athens',
    lat: 37.9740, lng: 23.7210,
    startsIn: 34, hour: 21, durationHours: 3, capacity: 120,
    description:
      'A 1927 silent feature accompanied by a live three-piece score, projected under the Acropolis.',
    tickets: [{ name: 'Admission', price: 12, quantity: 120 }],
    status: EventStatus.CANCELLED,
    cancellationReason:
      'The venue sustained storm damage to the projection booth and cannot host the screening on this date.',
  },
];

/** (attendee, event title, ticket index, quantity) */
const BOOKINGS: Array<[string, string, number, number]> = [
  ['maria.kosta',    'Athens Jazz Nights: The Quartet Sessions', 0, 2],
  ['maria.kosta',    'Baroque by Candlelight',                   1, 2],
  ['maria.kosta',    'Rooftop Cinema: Silent Film with Live Score', 0, 2],
  ['nikos.vlachos',  'Athens Jazz Nights: The Quartet Sessions', 2, 4],
  ['sofia.dimou',    'Athens Jazz Nights: The Quartet Sessions', 1, 1],
  ['thanos.rigas',   'Modern Web Architecture — Full Day Workshop', 1, 1],
  ['giorgos.petrou', 'Modern Web Architecture — Full Day Workshop', 0, 2],
  ['eleni.markou',   'Open Data Conference 2026',                0, 3],
  ['maria.kosta',    'Open Data Conference 2026',                1, 1],
  ['giorgos.petrou', 'Thessaloniki Street Food Festival',        1, 2],
  ['maria.kosta',    'Thessaloniki Street Food Festival',        0, 4],
  ['nikos.vlachos',  'Contemporary Dance: Fragments',            0, 2],
  ['eleni.markou',   'Cretan Wine Harvest Weekend',              1, 2],
  ['sofia.dimou',    'Minoan Archaeology Evening Lecture',       0, 1],
  ['thanos.rigas',   'Coastal Trail Run — 12km',                 0, 1],
  ['maria.kosta',    'Minoan Archaeology Evening Lecture',       0, 2],
];

/** (viewer, event title, times viewed) — the cold-start signal of spec §13. */
const VIEWS: Array<[string, string, number]> = [
  ['maria.kosta',    'Contemporary Dance: Fragments',            3],
  ['maria.kosta',    'Late Night Electronic Session',            1],
  ['maria.kosta',    'Cretan Wine Harvest Weekend',              2],
  ['sofia.dimou',    'Baroque by Candlelight',                   4],
  ['sofia.dimou',    'Open Data Conference 2026',                1],
  ['nikos.vlachos',  'Thessaloniki Street Food Festival',        2],
  ['nikos.vlachos',  'Baroque by Candlelight',                   1],
  ['giorgos.petrou', 'Coastal Trail Run — 12km',                 5],
  ['giorgos.petrou', 'Athens Jazz Nights: The Quartet Sessions', 1],
  ['thanos.rigas',   'Minoan Archaeology Evening Lecture',       3],
  ['thanos.rigas',   'Open Data Conference 2026',                2],
  ['eleni.markou',   'Modern Web Architecture — Full Day Workshop', 2],
  ['eleni.markou',   'Contemporary Dance: Fragments',            1],
];

async function run(): Promise<void> {
  const dataSource = await AppDataSource.initialize();

  try {
    await dataSource.transaction(async (manager) => {
      // ── 1. Wipe, preserving the administrator ────────────────────
      console.log('Clearing application data...');

      // Order matters: children before parents, even with CASCADE, so the
      // intent is explicit rather than relying on the schema.
      for (const table of [
        'user_factors',
        'event_factors',
        'recommendation_models',
        'interactions',
        'event_views',
        'messages',
        'bookings',
        'event_photos',
        'event_categories',
        'ticket_types',
        'events',
        'refresh_tokens',
      ]) {
        await manager.query(`DELETE FROM ${table}`);
      }

      const removed = await manager.query(
        `DELETE FROM users WHERE role <> $1 RETURNING id`,
        [UserRole.ADMIN],
      );
      console.log(`  removed ${removed.length} non-administrator account(s)`);

      // Restart the human-readable code sequences so the demo starts clean.
      await manager.query(`ALTER SEQUENCE event_code_seq RESTART WITH 1000`);
      await manager.query(`ALTER SEQUENCE booking_code_seq RESTART WITH 500`);

      // ── 2. Users ─────────────────────────────────────────────────
      const admin = await manager.findOne(User, { where: { role: UserRole.ADMIN } });
      if (!admin) {
        throw new Error('No administrator found. Run "npm run seed" first.');
      }
      console.log(`Administrator preserved: ${admin.username}`);

      const passwordHash = await bcrypt.hash(PASSWORD, 12);
      const byUsername = new Map<string, User>();

      for (const person of PEOPLE) {
        const user = manager.create(User, {
          username: person.username,
          passwordHash,
          firstName: person.firstName,
          lastName: person.lastName,
          email: `${person.username}@example.com`,
          phone: person.phone,
          address: person.address,
          city: person.city,
          postalCode: null,
          country: 'Greece',
          latitude: person.lat,
          longitude: person.lng,
          taxId: person.taxId,
          role: UserRole.USER,
          status: UserStatus.APPROVED,
        });
        byUsername.set(person.username, await manager.save(User, user));
      }

      // One account left deliberately PENDING, so the approval queue of
      // spec §4 has something in it on a fresh install.
      await manager.save(
        User,
        manager.create(User, {
          username: 'anna.pending',
          passwordHash,
          firstName: 'Anna',
          lastName: 'Georgiou',
          email: 'anna.georgiou@example.com',
          phone: '2101000077',
          address: 'Kifisias 210',
          city: 'Athens',
          postalCode: '11525',
          country: 'Greece',
          latitude: 38.0201,
          longitude: 23.7930,
          taxId: '100000077',
          role: UserRole.USER,
          status: UserStatus.PENDING,
        }),
      );
      console.log(`Created ${PEOPLE.length} approved user(s) + 1 awaiting approval`);

      // ── 3. Events and ticket types ───────────────────────────────
      const categories = await manager.find(Category);
      const bySlug = new Map(categories.map((entry) => [entry.slug, entry]));
      const eventsByTitle = new Map<string, Event>();
      const ticketsByEvent = new Map<string, TicketType[]>();

      for (const spec of EVENTS) {
        const organizer = byUsername.get(spec.organizer)!;
        const [{ value }] = await manager.query(
          `SELECT nextval('event_code_seq')::text AS value`,
        );

        const start = day(spec.startsIn, spec.hour);
        const end = new Date(start.getTime() + spec.durationHours * 3600_000);

        /*
         * An event that should end up CANCELLED is created as PUBLISHED and
         * cancelled AFTER its bookings exist.
         *
         * The trigger enforce_bookable_event refuses to insert a booking for
         * an event that is not PUBLISHED — correctly, since spec §7γ forbids
         * new bookings on a cancelled event. Seeding therefore has to follow
         * the same sequence a real organizer does: publish, sell, then cancel.
         */
        const initialStatus =
          spec.status === EventStatus.CANCELLED ? EventStatus.PUBLISHED : spec.status;

        const event = await manager.save(
          Event,
          manager.create(Event, {
            code: `EV${value}`,
            title: spec.title,
            eventType: spec.eventType,
            venue: spec.venue,
            address: spec.address,
            city: spec.city,
            country: 'Greece',
            latitude: spec.lat,
            longitude: spec.lng,
            startDateTime: start,
            endDateTime: end,
            capacity: spec.capacity,
            reservedSeats: 0,
            description: spec.description,
            status: initialStatus,
            organizerId: organizer.id,
            categories: spec.categories
              .map((slug) => bySlug.get(slug))
              .filter((entry): entry is Category => entry !== undefined),
            publishedAt: initialStatus === EventStatus.DRAFT ? null : new Date(),
            // Cancellation fields are applied in the dedicated pass below.
            cancelledAt: null,
            cancellationReason: null,
          }),
        );

        const tickets: TicketType[] = [];
        for (let index = 0; index < spec.tickets.length; index += 1) {
          const ticket = spec.tickets[index];
          tickets.push(
            await manager.save(
              TicketType,
              manager.create(TicketType, {
                code: `T${index + 1}`,
                eventId: event.id,
                name: ticket.name,
                price: ticket.price,
                quantity: ticket.quantity,
                available: ticket.quantity,
              }),
            ),
          );
        }

        eventsByTitle.set(spec.title, event);
        ticketsByEvent.set(event.id, tickets);
      }
      console.log(`Created ${EVENTS.length} event(s) with ticket types`);

      // ── 4. Bookings ──────────────────────────────────────────────
      // The counters are maintained explicitly here, exactly as the booking
      // service does inside its transaction, so the CHECK constraints and the
      // capacity trigger remain satisfied.
      let bookingCount = 0;
      for (const [username, title, ticketIndex, quantity] of BOOKINGS) {
        const attendee = byUsername.get(username);
        const event = eventsByTitle.get(title);
        if (!attendee || !event) continue;

        const ticket = ticketsByEvent.get(event.id)?.[ticketIndex];
        if (!ticket || ticket.available < quantity) continue;

        const [{ value }] = await manager.query(
          `SELECT nextval('booking_code_seq')::text AS value`,
        );
        const bookedAt = new Date(Date.now() - Math.random() * 12 * 86_400_000);

        await manager.save(
          Booking,
          manager.create(Booking, {
            code: `B${value}`,
            eventId: event.id,
            attendeeId: attendee.id,
            ticketTypeId: ticket.id,
            numberOfTickets: quantity,
            unitPrice: Number(ticket.price),
            totalCost: Number((Number(ticket.price) * quantity).toFixed(2)),
            status: BookingStatus.CONFIRMED,
            bookedAt,
            cancelledAt: null,
          }),
        );

        ticket.available -= quantity;
        await manager.update(TicketType, { id: ticket.id }, { available: ticket.available });
        await manager.increment(Event, { id: event.id }, 'reservedSeats', quantity);

        await manager.save(
          Interaction,
          manager.create(Interaction, {
            userId: attendee.id,
            eventId: event.id,
            source: InteractionSource.BOOKING,
            rating: RATING_BOOKING,
            occurredAt: bookedAt,
          }),
        );
        bookingCount += 1;
      }
      console.log(`Created ${bookingCount} booking(s) with matching interactions`);

      // ── 4b. Cancel the events that should end up cancelled ───────
      // Mirrors EventsService.cancel + BookingsService.cancelAllForEvent:
      // bookings are marked, never deleted (spec §7γ), and their seats are
      // released so the counters stay truthful.
      for (const spec of EVENTS.filter((entry) => entry.status === EventStatus.CANCELLED)) {
        const event = eventsByTitle.get(spec.title);
        if (!event) continue;

        const affected = await manager.find(Booking, {
          where: { eventId: event.id, status: BookingStatus.CONFIRMED },
        });

        for (const booking of affected) {
          await manager.update(
            Booking,
            { id: booking.id },
            { status: BookingStatus.CANCELLED, cancelledAt: new Date() },
          );
          await manager.increment(
            TicketType,
            { id: booking.ticketTypeId },
            'available',
            booking.numberOfTickets,
          );
          await manager.decrement(
            Event,
            { id: event.id },
            'reservedSeats',
            booking.numberOfTickets,
          );
        }

        await manager.update(
          Event,
          { id: event.id },
          {
            status: EventStatus.CANCELLED,
            cancelledAt: new Date(),
            cancellationReason: spec.cancellationReason ?? null,
          },
        );

        console.log(
          `Cancelled "${spec.title}" — ${affected.length} booking(s) marked and seats released`,
        );
      }

      // ── 5. Views ─────────────────────────────────────────────────
      let viewCount = 0;
      for (const [username, title, times] of VIEWS) {
        const viewer = byUsername.get(username);
        const event = eventsByTitle.get(title);
        if (!viewer || !event || event.organizerId === viewer.id) continue;

        const lastViewedAt = new Date(Date.now() - Math.random() * 7 * 86_400_000);

        await manager.save(
          EventView,
          manager.create(EventView, {
            userId: viewer.id,
            eventId: event.id,
            viewCount: times,
            lastViewedAt,
          }),
        );

        // Only when there is no stronger BOOKING signal for the same pair.
        const existing = await manager.findOne(Interaction, {
          where: { userId: viewer.id, eventId: event.id, source: InteractionSource.BOOKING },
        });
        if (!existing) {
          await manager.save(
            Interaction,
            manager.create(Interaction, {
              userId: viewer.id,
              eventId: event.id,
              source: InteractionSource.VIEW,
              rating: RATING_VIEW,
              occurredAt: lastViewedAt,
            }),
          );
        }
        viewCount += 1;
      }
      console.log(`Created ${viewCount} view record(s)`);

      // ── 6. Messages ──────────────────────────────────────────────
      const jazz = eventsByTitle.get('Athens Jazz Nights: The Quartet Sessions')!;
      const eleni = byUsername.get('eleni.markou')!;
      const maria = byUsername.get('maria.kosta')!;

      const question = await manager.save(
        Message,
        manager.create(Message, {
          senderId: maria.id,
          recipientId: eleni.id,
          eventId: jazz.id,
          subject: 'Step-free access to the venue',
          body: 'Hello — is there step-free access to the club, and are the table seats reachable without stairs? Thank you.',
          kind: MessageKind.DIRECT,
          createdAt: new Date(Date.now() - 3 * 86_400_000),
        }),
      );

      await manager.save(
        Message,
        manager.create(Message, {
          senderId: eleni.id,
          recipientId: maria.id,
          eventId: jazz.id,
          parentId: question.id,
          subject: 'Re: Step-free access to the venue',
          body: 'Hello Maria. Yes — there is a ramp at the side entrance on Trivonianou and the table seating is all on the ground floor. Tell the door staff and they will show you the way.',
          kind: MessageKind.DIRECT,
          readAt: new Date(Date.now() - 2 * 86_400_000),
          createdAt: new Date(Date.now() - 2.5 * 86_400_000),
        }),
      );

      // The automatic notice of spec §10, for the cancelled screening.
      const cinema = eventsByTitle.get('Rooftop Cinema: Silent Film with Live Score')!;
      const nikos = byUsername.get('nikos.vlachos')!;
      await manager.save(
        Message,
        manager.create(Message, {
          senderId: nikos.id,
          recipientId: maria.id,
          eventId: cinema.id,
          subject: `Event cancelled: ${cinema.title}`,
          body:
            `The event "${cinema.title}" has been cancelled.\n\n` +
            `Reason: ${cinema.cancellationReason}\n\n` +
            'Your booking has been marked as cancelled. We are sorry for the inconvenience.',
          kind: MessageKind.EVENT_CANCELLATION,
          createdAt: new Date(Date.now() - 86_400_000),
        }),
      );
      console.log('Created 3 message(s), including one cancellation notice');
    });

    // ── 7. Uploaded photos ─────────────────────────────────────────
    const uploadRoot = path.resolve(process.cwd(), 'uploads', 'events');
    try {
      await fs.rm(uploadRoot, { recursive: true, force: true });
      await fs.mkdir(uploadRoot, { recursive: true });
      console.log('Cleared uploaded photos');
    } catch {
      // Nothing uploaded yet.
    }

    // ── Summary ────────────────────────────────────────────────────
    const counts = await AppDataSource.query(`
      SELECT
        (SELECT COUNT(*) FROM users)        AS users,
        (SELECT COUNT(*) FROM events)       AS events,
        (SELECT COUNT(*) FROM ticket_types) AS ticket_types,
        (SELECT COUNT(*) FROM bookings)     AS bookings,
        (SELECT COUNT(*) FROM event_views)  AS views,
        (SELECT COUNT(*) FROM messages)     AS messages,
        (SELECT COUNT(*) FROM interactions) AS interactions
    `);
    console.log('\nFinal state:');
    console.table(counts[0]);
    console.log(`\nAll demo accounts use the password: ${PASSWORD}`);
    console.log('Next: train the recommendation model (see the README).');
  } finally {
    await AppDataSource.destroy();
  }
}

run()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('Demo seed failed:', error);
    process.exit(1);
  });