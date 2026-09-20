import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { EventDetail, EventSummary, Paginated } from '@tedi/shared';
import { EventSearchService } from './event-search.service';
import { EventViewsService } from './event-views.service';
import { EventQueryDto } from './dto/event-query.dto';
import { Public } from '../common/decorators/public.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

@ApiTags('events (public)')
@Controller('events')
export class PublicEventsController {
  constructor(
    private readonly search: EventSearchService,
    private readonly views: EventViewsService,
  ) {}

  // Endpoint for anyone to view and search events
  // We declare it as public so that visitors can do it too
  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse and search events' })
  findAll(@Query() query: EventQueryDto): Promise<Paginated<EventSummary>> {
    return this.search.search(query);
  }

  // Endpoint for anyone to see the event page 
  @Public()
  // We declare it public because visitors can see it too, but
  // we use optional auth because when members visit the event, the visit
  // is recorded for the training model
  @UseGuards(OptionalJwtAuthGuard)
  @Get(':id')
  @ApiOperation({ summary: 'Event details, including coordinates for the map (spec §9)' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ): Promise<EventDetail> {
    const event = await this.search.findPublicDetail(id, user);

    if (user && user.id !== event.organizer.id) {
      void this.views.record(id, user.id);
    }

    return event;
  }
}