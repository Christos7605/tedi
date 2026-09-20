import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { Booking } from './entities/booking.entity';
import { Event } from '../events/entities/event.entity';
import { TicketType } from '../ticket-types/entities/ticket-type.entity';
import { Interaction } from '../recommendations/entities/interaction.entity';
import { CodeGeneratorService } from '../common/services/code-generator.service';

@Module({
  imports: [TypeOrmModule.forFeature([Booking, Event, TicketType, Interaction])],
  controllers: [BookingsController],
  providers: [BookingsService, CodeGeneratorService],
  // We export BookingService so the events module can cancel bookings when an event is cancelled
  exports: [BookingsService],
})
export class BookingsModule {}