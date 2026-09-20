import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsController } from './events.controller';
import { PublicEventsController } from './public-events.controller';
import { CategoriesController } from './categories.controller';
import { PhotosController } from './photos.controller';
import { EventsService } from './events.service';
import { EventLifecycleService } from './event-lifecycle.service';
import { EventSearchService } from './event-search.service';
import { EventViewsService } from './event-views.service';
import { CategoriesService } from './categories.service';
import { PhotosService } from './photos.service';
import { Event } from './entities/event.entity';
import { Category } from './entities/category.entity';
import { EventPhoto } from './entities/event-photo.entity';
import { EventView } from './entities/event-view.entity';
import { Interaction } from '../recommendations/entities/interaction.entity';
import { TicketType } from '../ticket-types/entities/ticket-type.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingsModule } from '../bookings/bookings.module';
import { MessagesModule } from '../messages/messages.module';
import { CodeGeneratorService } from '../common/services/code-generator.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Event,
      Category,
      EventPhoto,
      EventView,
      Interaction,
      TicketType,
      Booking,
    ]),
    // Events depends on bookings to cancel them
    BookingsModule,
    // Events depends on messages to notify attendees
    MessagesModule,
  ],
  controllers: [
    EventsController,
    CategoriesController,
    PhotosController,
    PublicEventsController,
  ],
  providers: [
    EventsService,
    EventLifecycleService,
    EventSearchService,
    EventViewsService,
    CategoriesService,
    PhotosService,
    CodeGeneratorService,
  ],
  exports: [EventsService, EventSearchService, EventLifecycleService, CategoriesService, TypeOrmModule],
})
export class EventsModule {}