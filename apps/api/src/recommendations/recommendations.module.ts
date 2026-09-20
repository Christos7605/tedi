import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';
import { TrainingService } from './training.service';
import { Interaction } from './entities/interaction.entity';
import { RecommendationModel } from './entities/recommendation-model.entity';
import { UserFactor } from './entities/user-factor.entity';
import { EventFactor } from './entities/event-factor.entity';
import { Event } from '../events/entities/event.entity';
import { EventView } from '../events/entities/event-view.entity';
import { Booking } from '../bookings/entities/booking.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Interaction,
      RecommendationModel,
      UserFactor,
      EventFactor,
      Event,
      EventView,
      Booking,
    ]),
  ],
  controllers: [RecommendationsController],
  providers: [RecommendationsService, TrainingService],
  exports: [RecommendationsService, TrainingService],
})
export class RecommendationsModule {}