import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Check to make sure there is a rejection reason
export class RejectUserDto {
  @ApiProperty({ description: 'Shown to the applicant and kept for audit' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}