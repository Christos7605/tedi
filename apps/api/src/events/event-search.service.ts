import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, type SelectQueryBuilder } from 'typeorm';
import {
  EventStatus,
  UserRole,
  type EventDetail,
  type EventSummary,
  type Paginated,
} from '@tedi/shared';
import { Event } from './entities/event.entity';
import { EventsService } from './events.service';
import { paginate } from '../common/dto/pagination.dto';
import { toEventSummary } from './event.mapper';
import { EventQueryDto, EventSort } from './dto/event-query.dto';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// Statuses shown in the browse listing are only published events, since
// cancelled events should not be advertised, completed events are completed
// and draft are private to the organizer
const LIST_STATUSES: EventStatus[] = [EventStatus.PUBLISHED];

// Statuses that can be reached via a direct link, where only draft events are excluded since
// they belong to the organizer
const DETAIL_STATUSES: EventStatus[] = [EventStatus.PUBLISHED, EventStatus.COMPLETED, EventStatus.CANCELLED];

@Injectable()
export class EventSearchService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
    private readonly eventsService: EventsService,
  ) {}

  // Function to search for an event
  async search(query: EventQueryDto): Promise<Paginated<EventSummary>> {
    // We first query over event ids to find the matching records to paginate them
    const total = await this.buildFilter(query)
      .select('COUNT(DISTINCT event.id)', 'count')
      .getRawOne<{ count: string }>()
      .then((row) => Number(row?.count ?? 0));

    // We check if there are actually any records
    if (total === 0) {
      return paginate<EventSummary>([], 0, query.page, query.limit);
    }

    // Then we select the event ids, the min ticket price and the start time
    const idQb = this.buildFilter(query)
      .select('event.id', 'id')
      .addSelect('MIN(ticketType.price)', 'min_price')
      .addSelect('event.startDateTime', 'start_date_time')
      .groupBy('event.id');

    // We apply the text search
    if (query.q) {
      idQb.addSelect(
        `ts_rank("event"."search_vector", websearch_to_tsquery('simple', :q))`,
        'rank',
      );
    }

    // Then we apply the sorting
    this.applySort(idQb, query);

    // We paginate the rows
    const rows = await idQb
      .offset((query.page - 1) * query.limit)
      .limit(query.limit)
      .getRawMany<{ id: string }>();

    const ids = rows.map((row) => row.id);
    if (ids.length === 0) {
      return paginate<EventSummary>([], total, query.page, query.limit);
    }

    // We join the events with the categories, ticket types and photos
    const events = await this.events.find({
      where: { id: In(ids) },
      relations: { categories: true, ticketTypes: true, photos: true },
    });

    // Since find() does not preserve the ordering of In() we restore the ranked order
    const byId = new Map(events.map((event) => [event.id, event]));
    const ordered = ids
      .map((id) => byId.get(id))
      .filter((event): event is Event => event !== undefined);

    // Lastly we return a paginated, sanitized event summary for each event
    return paginate(ordered.map(toEventSummary), total, query.page, query.limit);
  }

  // Function to return the details of an event
  async findPublicDetail(id: string, user?: AuthenticatedUser): Promise<EventDetail> {
    // We check if the event id is valid
    const event = await this.events.findOne({ where: { id } });
    if (!event) throw new NotFoundException('Event not found');

    // We then check if the event is not draft (which is private to the organzer)
    if (!DETAIL_STATUSES.includes(event.status)) {
      // If it is draft, we check if the user has the right to see the event's private details
      const isOwner = user?.id === event.organizerId;
      const isAdmin = user?.role === UserRole.ADMIN;
      if (!isOwner && !isAdmin) {
        // We throw Not found in order not to make the event visible
        throw new NotFoundException('Event not found');
      }
    }

    // We return the event details sanitized
    return this.eventsService.findOneDetail(id);
  }

  // Function to construct filters for the search
  private buildFilter(query: EventQueryDto): SelectQueryBuilder<Event> {
    // By default we check only for published events 
    const qb = this.events
      .createQueryBuilder('event')
      .leftJoin('event.ticketTypes', 'ticketType')
      .where('event.status IN (:...statuses)', { statuses: this.listStatuses(query) });

    // Check if any category was provided and filter the events by it
    if (query.category?.length) {
      qb.innerJoin('event.categories', 'filterCategory').andWhere(
        'filterCategory.slug IN (:...slugs)',
        { slugs: query.category },
      );
    }

    // Check if text search was provided and filter the events by it
    // We are using a generated tsvector, with a trigram fallback so a partial word matches
    if (query.q) {
      qb.andWhere(
        `("event"."search_vector" @@ websearch_to_tsquery('simple', :q)
          OR event.title ILIKE :qLike
          OR event.venue ILIKE :qLike
          OR event.city ILIKE :qLike)`,
        { q: query.q, qLike: `%${query.q}%` },
      );
    }

    // Check if date filters were applied for the event
    if (query.dateFrom) {
      qb.andWhere('event.startDateTime >= :dateFrom', { dateFrom: new Date(query.dateFrom) });
    }
    if (query.dateTo) {
      qb.andWhere('event.startDateTime <= :dateTo', { dateTo: new Date(query.dateTo) });
    }

    // Check if venue filters were applied for the event
    if (query.city) {
      qb.andWhere('event.city ILIKE :city', { city: `%${query.city}%` });
    }
    if (query.country) {
      qb.andWhere('event.country ILIKE :country', { country: `%${query.country}%` });
    }

    // Check if any of the ticket price ranges apply to the event
    if (query.minPrice !== undefined) {
      qb.andWhere('ticketType.price >= :minPrice', { minPrice: query.minPrice });
    }
    if (query.maxPrice !== undefined) {
      qb.andWhere('ticketType.price <= :maxPrice', { maxPrice: query.maxPrice });
    }

    // Check if we search only for available events
    if (query.availableOnly) {
      qb.andWhere('event.reservedSeats < event.capacity').andWhere('ticketType.available > 0');
    }

    return qb;
  }

  // Function to list event statuses 
  private listStatuses(query: EventQueryDto): EventStatus[] {
    // We start with published events only
    const statuses = [...LIST_STATUSES];
    // We check if the user wants to see cancelled and completed events too
    if (query.includeCancelled) statuses.push(EventStatus.CANCELLED);
    if (query.includeCompleted) statuses.push(EventStatus.COMPLETED);
    return statuses;
  }

  // Function to apply sorting in a query
  private applySort(qb: SelectQueryBuilder<Event>, query: EventQueryDto): void {
    // We get the type of sorting
    const sort = query.sort ?? (query.q ? EventSort.RELEVANCE : EventSort.DATE_ASC);

    // We adjust the sorting based on the type we got
    switch (sort) {
      case EventSort.RELEVANCE:
        if (query.q) {
          qb.orderBy('rank', 'DESC').addOrderBy('event.startDateTime', 'ASC');
        } else {
          qb.orderBy('event.startDateTime', 'ASC');
        }
        break;
      case EventSort.DATE_DESC:
        qb.orderBy('event.startDateTime', 'DESC');
        break;
      case EventSort.PRICE_ASC:
        qb.orderBy('MIN(ticketType.price)', 'ASC');
        break;
      case EventSort.PRICE_DESC:
        qb.orderBy('MIN(ticketType.price)', 'DESC');
        break;
      case EventSort.TITLE_ASC:
        qb.orderBy('event.title', 'ASC');
        break;
      case EventSort.DATE_ASC:
      default:
        qb.orderBy('event.startDateTime', 'ASC');
        break;
    }

    // Tie-break sort to ensure paging is always the same 
    qb.addOrderBy('event.id', 'ASC');
  }
}