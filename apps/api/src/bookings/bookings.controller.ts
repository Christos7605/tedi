import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { BookingSummary, OrganizerBooking, Paginated } from '@tedi/shared';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';


// No route needs public decorator, all routes use JwtAuthGuard
@ApiTags('bookings')
@ApiBearerAuth()
@Controller()
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  // Endpoint for a user to create a booking for an event
  @Post('events/:eventId/bookings')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Submit a booking (irreversible)' })
  @ApiResponse({ status: 409, description: 'Sold out, cancelled, or capacity exceeded' })
  create(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: CreateBookingDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingSummary> {
    return this.bookings.create(eventId, dto, user);
  }

  // Endpoint to see personal bookings
  @Get('bookings/me')
  @ApiOperation({ summary: "The authenticated user's own bookings" })
  findMine(
    @Query() pagination: PaginationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Paginated<BookingSummary>> {
    return this.bookings.findMine(user.id, pagination.page, pagination.limit);
  }

  // Endpoint for a creator of an event to view all bookings associated with it
  @Get('events/:eventId/bookings')
  @ApiOperation({ summary: 'Bookings for an event — organizer or admin only' })
  findForEvent(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Query() pagination: PaginationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Paginated<OrganizerBooking>> {
    return this.bookings.findForEvent(eventId, user, pagination.page, pagination.limit);
  }

  // Endpoint for a user to look up a single booking
  @Get('bookings/:id')
  @ApiOperation({ summary: 'A single booking' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingSummary> {
    return this.bookings.findOne(id, user);
  }
}