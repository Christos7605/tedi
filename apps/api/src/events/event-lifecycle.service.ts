import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { EventStatus } from '@tedi/shared';
import { Event } from './entities/event.entity';

@Injectable()
export class EventLifecycleService implements OnModuleInit {
  private readonly logger = new Logger(EventLifecycleService.name);

  constructor(@InjectRepository(Event) private readonly events: Repository<Event>) {}

  // Function that runs at startup and gathers all events that have finished while the server was down
  // rather than waiting for the cron job
  async onModuleInit(): Promise<void> {
    const completed = await this.completeExpiredEvents();
    if (completed > 0) {
      this.logger.log(`Startup reconciliation: ${completed} event(s) marked COMPLETED`);
    }
  }

  // Scheduled job to update events hourly if they are finished
  @Cron(CronExpression.EVERY_HOUR, { name: 'complete-expired-events' })
  async handleHourlyCompletion(): Promise<void> {
    const completed = await this.completeExpiredEvents();
    if (completed > 0) {
      this.logger.log(`${completed} event(s) marked COMPLETED`);
    }
  }

  // Function to set expired events as completed
  async completeExpiredEvents(now: Date = new Date()): Promise<number> {
    // We check for events that have not been completed by the cron job
    const result = await this.events.update(
      {
        status: EventStatus.PUBLISHED,
        endDateTime: LessThan(now),
      },
      { status: EventStatus.COMPLETED },
    );

    // We return the number of rows changed
    return result.affected ?? 0;
  }
}