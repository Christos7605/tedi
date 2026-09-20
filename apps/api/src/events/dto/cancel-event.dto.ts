import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Check that the cancellation reason is present
export class CancelEventDto {
  @ApiProperty({ description: 'Shown to attendees in the cancellation notice' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}