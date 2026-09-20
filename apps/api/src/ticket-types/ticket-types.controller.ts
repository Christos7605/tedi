import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { TicketTypeView } from '@tedi/shared';
import { TicketTypesService } from './ticket-types.service';
import { CreateTicketTypeDto, UpdateTicketTypeDto } from './dto/ticket-type.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

@ApiTags('ticket-types')
@ApiBearerAuth()
@Controller('events/:eventId/ticket-types')
export class TicketTypesController {
  constructor(private readonly ticketTypes: TicketTypesService) {}

  // Endpoint for a user to get the ticket types of an event
  @Get()
  @ApiOperation({ summary: 'Ticket types of an event' })
  findAll(@Param('eventId', ParseUUIDPipe) eventId: string): Promise<TicketTypeView[]> {
    return this.ticketTypes.findAll(eventId);
  }

  // Endpoint for the organizer of an event to add a ticket type
  @Post()
  @ApiOperation({ summary: 'Add a ticket type' })
  @ApiResponse({ status: 409, description: 'Would exceed the capacity of the event' })
  create(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: CreateTicketTypeDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TicketTypeView> {
    return this.ticketTypes.create(eventId, dto, user);
  }

  // Endpoint for an organizer to update a ticket type
  @Patch(':ticketTypeId')
  @ApiOperation({ summary: 'Update a ticket type' })
  update(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('ticketTypeId', ParseUUIDPipe) ticketTypeId: string,
    @Body() dto: UpdateTicketTypeDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TicketTypeView> {
    return this.ticketTypes.update(eventId, ticketTypeId, dto, user);
  }

  // Endpoint for an organizer to delete an unsold ticket type
  @Delete(':ticketTypeId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an unsold ticket type' })
  remove(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('ticketTypeId', ParseUUIDPipe) ticketTypeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ deleted: true }> {
    return this.ticketTypes.remove(eventId, ticketTypeId, user);
  }
}