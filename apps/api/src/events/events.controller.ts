import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import {
  EventStatus,
  UserRole,
  type EventDetail,
  type EventSummary,
  type Paginated,
} from '@tedi/shared';
import { EventsService } from './events.service';
import { EventLifecycleService } from './event-lifecycle.service';
import { MessagesService } from '../messages/messages.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { CancelEventDto } from './dto/cancel-event.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// Dto to check before calling the actual functions
class MyEventsQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(EventStatus)
  status?: EventStatus;
}

@ApiTags('events')
@ApiBearerAuth()
@Controller('events')
export class EventsController {
  private readonly logger = new Logger(EventsController.name);

  constructor(
    private readonly events: EventsService,
    private readonly messages: MessagesService,
    private readonly lifecycle: EventLifecycleService,
  ) {}

  // Endpoint to mark an event as completed
  // The transition runs hourly too but we can set it manually instead of waiting for the scheduler
  @Post('maintenance/complete-expired')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark finished events COMPLETED now (administrator only)' })
  async completeExpired(): Promise<{ completed: number }> {
    return { completed: await this.lifecycle.completeExpiredEvents() };
  }

  // Endpoint to create an event as draft
  @Post()
  @ApiOperation({ summary: 'Create an event as DRAFT' })
  @ApiResponse({ status: 400, description: 'Ticket quantities exceed capacity' })
  create(
    @Body() dto: CreateEventDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EventDetail> {
    return this.events.create(dto, user);
  }

  // Endpoint for a user to get the events that he organizes
  // We declare it before ':id' so "mine" is never parsed as a UUID
  @Get('mine')
  @ApiOperation({ summary: 'Events organized by the authenticated user' })
  findMine(
    @Query() query: MyEventsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Paginated<EventSummary>> {
    return this.events.findMine(user, query.page, query.limit, query.status);
  }

  // Endpoint for an organizer to update his event
  @Patch(':id')
  @ApiOperation({ summary: 'Update an event' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEventDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EventDetail> {
    return this.events.update(id, dto, user);
  }

  // Endpoint for an organizer to publish his event
  @Patch(':id/publish')
  @ApiOperation({ summary: 'Publish a draft event' })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EventDetail> {
    return this.events.publish(id, user);
  }

  // Endpoint for an organizer to cancel his event and notify the attendees
  // The notification is sent after the cancellation is being done
  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel a published event and notify attendees' })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelEventDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EventDetail> {
    // We get the event and the attendees for this event
    const { event, notifiedAttendeeIds } = await this.events.cancel(id, dto.reason, user);

    try {
      // Then we broadcast the cancellation of the event to the attendees
      await this.messages.broadcastEventCancellation(
        id,
        event.organizer.id,
        notifiedAttendeeIds,
        dto.reason,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Event ${event.code} was cancelled but the notification failed: ${(error as Error).message}`,
      );
    }

    return event;
  }

  // Endpoint for an organizer to delete his event, before the first booking happens
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an event - only before any booking' })
  @ApiResponse({ status: 409, description: 'The event already has bookings' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ deleted: true }> {
    return this.events.remove(id, user);
  }
}