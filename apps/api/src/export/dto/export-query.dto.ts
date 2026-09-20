import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsISO8601, IsOptional, IsUUID } from 'class-validator';
import { EventStatus } from '@tedi/shared';

// Checks for the validity of the exported events
export class ExportQueryDto {
  @ApiPropertyOptional({ enum: EventStatus })
  @IsOptional()
  @IsEnum(EventStatus)
  status?: EventStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  organizerId?: string;

  @ApiPropertyOptional({ description: 'Events starting on or after this instant' })
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ description: 'Events starting on or before this instant' })
  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}