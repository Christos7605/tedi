import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Equals, IsInt, IsUUID, Max, Min } from 'class-validator';

export class CreateBookingDto {
  // Documentation
  @ApiProperty({ format: 'uuid', description: 'Ticket type being booked' })

  // Ensure ticket type id is uuid
  @IsUUID('4', { message: 'ticketTypeId must be a valid identifier' })
  ticketTypeId!: string;

  // Check that the amount of tickets is between 1 and 10 and is a number
  @ApiProperty({ minimum: 1, maximum: 10 })
  @Type(() => Number)
  @IsInt({ message: 'numberOfTickets must be a whole number' })
  @Min(1, { message: 'You must book at least one ticket' })
  @Max(10, { message: 'A single booking is limited to 10 tickets' })
  numberOfTickets!: number;

  // Ensure the booking is confirmed first before processing it
  @ApiProperty({ enum: [true], description: 'Must be true - booking is irreversible' })
  @Equals(true, { message: 'The booking must be explicitly confirmed' })
  confirmed!: true;
}