import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import {
  EventStatus,
  ModelStatus,
  RecommendationSource,
  type RecommendedEvent,
  type RecommendationsResponse,
} from '@tedi/shared';
import { Event } from '../events/entities/event.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { EventView } from '../events/entities/event-view.entity';
import { RecommendationModel } from './entities/recommendation-model.entity';
import { UserFactor } from './entities/user-factor.entity';
import { EventFactor } from './entities/event-factor.entity';
import { predictRating } from './biased-mf';

// We have 3 tiers of recommendation, in order of preference:
// MODEL, which means trained factors exist for this user so we make a biased MF prediction
// CONTENT, which means the user has viewed events but has no factors yet so we rank by category overlap with what he has viewed
// POPULAR, which means no history at allfor the user, so we give the most booked upcoming events
@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Function that gives the recommended events for a user
  async forUser(userId: string, limit = 10): Promise<RecommendationsResponse> {
    // Find events that the user has not already booked
    const candidates = await this.candidateEvents(userId);
    if (candidates.length === 0) {
      return { source: RecommendationSource.POPULAR, modelVersion: null, items: [] };
    }

    // Get the latest model
    const model = await this.latestReadyModel();

    // Find the user factor of the model
    if (model) {
      const userFactor = await this.dataSource.getRepository(UserFactor).findOne({
        where: { modelId: model.id, userId },
      });

      // We first score using the trained model
      if (userFactor) {
        const scored = await this.scoreWithModel(model, userFactor, candidates, limit);
        if (scored.length > 0) {
          return {
            source: RecommendationSource.MODEL,
            modelVersion: model.version,
            items: scored,
          };
        }
      }
    }

    // If the above is not possible, we score by the viewed events of the user
    const contentBased = await this.scoreByViewedCategories(userId, candidates, limit);
    if (contentBased.length > 0) {
      return { source: RecommendationSource.CONTENT, modelVersion: null, items: contentBased };
    }

    // Lastly, we score by the events' popularity
    return {
      source: RecommendationSource.POPULAR,
      modelVersion: null,
      items: await this.scoreByPopularity(candidates, limit),
    };
  }

  // Function that gives score based on the trained model
  private async scoreWithModel(
    model: RecommendationModel,
    userFactor: UserFactor,
    candidates: Event[],
    limit: number,
  ): Promise<RecommendedEvent[]> {
    const factors = await this.dataSource.getRepository(EventFactor).find({
      where: { modelId: model.id, eventId: In(candidates.map((event) => event.id)) },
    });

    const byEvent = new Map(factors.map((factor) => [factor.eventId, factor]));
    const globalMean = Number(model.globalMean);
    const userBias = Number(userFactor.bias);
    const userVector = userFactor.factors.map(Number);

    const scored: RecommendedEvent[] = [];
    for (const event of candidates) {
      const factor = byEvent.get(event.id);

      const itemBias = factor ? Number(factor.bias) : 0;
      const itemVector = factor ? factor.factors.map(Number) : new Array(userVector.length).fill(0);

      const score = predictRating(globalMean, userBias, itemBias, userVector, itemVector);

      scored.push(
        this.toRecommendation(
          event,
          Number(score.toFixed(4)),
          factor
            ? `Προβλεπόμενη βαθμολογία ${score.toFixed(2)} / 5 (μοντέλο v${model.version})`
            : `Εκτίμηση ${score.toFixed(2)} / 5 - νέα εκδήλωση χωρίς ιστορικό (μοντέλο v${model.version})`,
        ),
      );
    }

    // Events sharing the prior score are tied; order those by start date so
    // the soonest comes first rather than in arbitrary database order
    return scored
      .sort((a, b) => b.score - a.score || a.startDateTime.localeCompare(b.startDateTime))
      .slice(0, limit);
  }

  // Function that does a cold start from the viewed events of a user
  private async scoreByViewedCategories(
    userId: string,
    candidates: Event[],
    limit: number,
  ): Promise<RecommendedEvent[]> {
    const views = await this.dataSource.getRepository(EventView).find({
      where: { userId },
      relations: { event: { categories: true } },
      order: { lastViewedAt: 'DESC' },
      take: 50,
    });

    if (views.length === 0) return [];

    // We weigh each category by how often the user viewed events carrying it
    const weights = new Map<string, number>();
    for (const view of views) {
      for (const category of view.event.categories ?? []) {
        weights.set(category.id, (weights.get(category.id) ?? 0) + view.viewCount);
      }
    }
    if (weights.size === 0) return [];

    const maxWeight = Math.max(...weights.values());

    const scored: RecommendedEvent[] = [];
    for (const event of candidates) {
      let affinity = 0;
      const matched: string[] = [];
      for (const category of event.categories ?? []) {
        const weight = weights.get(category.id);
        if (weight) {
          affinity += weight / maxWeight;
          matched.push(category.name);
        }
      }
      if (affinity <= 0) continue;

      scored.push(
        this.toRecommendation(
          event,
          Number(affinity.toFixed(4)),
          `Με βάση εκδηλώσεις που έχετε δει: ${matched.join(', ')}`,
        ),
      );
    }

    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  // Function that gives score based on the events' popularity
  private async scoreByPopularity(
    candidates: Event[],
    limit: number,
  ): Promise<RecommendedEvent[]> {
    const rows = await this.dataSource
      .getRepository(Booking)
      .createQueryBuilder('booking')
      .select('booking.eventId', 'event_id')
      .addSelect('COUNT(*)', 'count')
      .where('booking.eventId IN (:...ids)', { ids: candidates.map((event) => event.id) })
      .groupBy('booking.eventId')
      .getRawMany<{ event_id: string; count: string }>();

    const counts = new Map(rows.map((row) => [row.event_id, Number(row.count)]));

    return candidates
      .map((event) => {
        const count = counts.get(event.id) ?? 0;
        return this.toRecommendation(
          event,
          count,
          count > 0 ? `Δημοφιλής - ${count} κρατήσεις` : 'Προσεχής εκδήλωση',
        );
      })
      .sort((a, b) => b.score - a.score || a.startDateTime.localeCompare(b.startDateTime))
      .slice(0, limit);
  }

  // Function to make sure that the events recommended for a user are not already booked by him
  private async candidateEvents(userId: string): Promise<Event[]> {
    const booked = await this.dataSource
      .getRepository(Booking)
      .find({ where: { attendeeId: userId }, select: { eventId: true } });
    const bookedIds = new Set(booked.map((booking) => booking.eventId));

    const events = await this.dataSource
      .getRepository(Event)
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.categories', 'category')
      .leftJoinAndSelect('event.ticketTypes', 'ticketType')
      .leftJoinAndSelect('event.photos', 'photo')
      .where('event.status = :status', { status: EventStatus.PUBLISHED })
      .andWhere('event.startDateTime > :now', { now: new Date() })
      .andWhere('event.reservedSeats < event.capacity')
      .andWhere('event.organizerId != :userId', { userId })
      .getMany();

    return events.filter((event) => !bookedIds.has(event.id));
  }

  // Helper function to get the latest model that is ready
  private async latestReadyModel(): Promise<RecommendationModel | null> {
    return this.dataSource.getRepository(RecommendationModel).findOne({
      where: { status: ModelStatus.READY },
      order: { version: 'DESC' },
    });
  }

  // Helper function to sanitize and display a recommended event
  private toRecommendation(event: Event, score: number, reason: string): RecommendedEvent {
    const prices = (event.ticketTypes ?? []).map((ticketType) => Number(ticketType.price));
    const cover =
      (event.photos ?? []).find((photo) => photo.isCover) ?? (event.photos ?? [])[0] ?? null;

    return {
      eventId: event.id,
      code: event.code,
      title: event.title,
      eventType: event.eventType,
      city: event.city,
      startDateTime: event.startDateTime.toISOString(),
      coverPhoto: cover ? cover.filename : null,
      minPrice: prices.length > 0 ? Math.min(...prices) : null,
      score,
      reason,
    };
  }
}