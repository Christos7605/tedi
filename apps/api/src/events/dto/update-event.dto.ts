import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { CreateEventDto } from './create-event.dto';

export class UpdateEventDto extends PartialType(
  // Ticket types are omitted deliberately since changing them affects availability and capacity, 
  // so they go through their own endpoints where the sold-seat checks live
  OmitType(CreateEventDto, ['ticketTypes'] as const),
) {
  // Override or redeclare latitude and longtitude if provided when updating an event
  @ApiPropertyOptional({ description: 'Set to null to clear the geographic location' })
  declare latitude?: number;

  @ApiPropertyOptional()
  declare longitude?: number;
}