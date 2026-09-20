import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { InteractionSource } from '@tedi/shared';
import { EventView } from './entities/event-view.entity';
import { Interaction } from '../recommendations/entities/interaction.entity';

// Since a booking for the event scores 5, a view scores 2 since it is weaker
const VIEW_RATING = 2;

@Injectable()
export class EventViewsService {
  private readonly logger = new Logger(EventViewsService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Function to record a view from an user for an event
  async record(eventId: string, userId: string): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        // Check if the user has already viewed this event
        const existingView = await manager.findOne(EventView, { where: { userId, eventId } });

        // If the user has viewed this event already, increase the counter and update the last viewed time
        if (existingView) {
          existingView.viewCount += 1;
          existingView.lastViewedAt = new Date();
          await manager.save(EventView, existingView);
        } else {
          // Otherwise save the event view for this user and event
          await manager.save(
            EventView,
            manager.create(EventView, {
              userId,
              eventId,
              viewCount: 1,
              lastViewedAt: new Date(),
            }),
          );
        }

        // Check if an interaction between the user and the event exists
        const existingInteraction = await manager.findOne(Interaction, {
          where: { userId, eventId, source: InteractionSource.VIEW },
        });

        // If it exists, modify the last occured time and save it
        if (existingInteraction) {
          existingInteraction.occurredAt = new Date();
          await manager.save(Interaction, existingInteraction);
        } else {
          // Otherwise save the new interaction between the user and event
          await manager.save(
            Interaction,
            manager.create(Interaction, {
              userId,
              eventId,
              source: InteractionSource.VIEW,
              rating: VIEW_RATING,
              occurredAt: new Date(),
            }),
          );
        }
      });
    } catch (error: unknown) {
      this.logger.warn(
        `Could not record view of ${eventId} by ${userId}: ${(error as Error).message}`,
      );
    }
  }
}