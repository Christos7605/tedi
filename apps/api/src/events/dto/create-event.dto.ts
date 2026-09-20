import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsISO8601,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

// Check that name, price and quantity are correctly given
export class TicketTypeInputDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Price may have at most 2 decimal places' })
  @Min(0)
  @Max(99_999.99)
  price!: number;

  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity!: number;
}

// Check that the event title exists, there is at least a category associated with the event,
// all the event fields are specified, latitude and longtitude are bounded and there is at least 1 ticket type
export class CreateEventDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ type: [String], description: 'DTD Category+ — at least one' })
  @IsArray()
  @ArrayMinSize(1, { message: 'Select at least one category' })
  @ArrayMaxSize(5)
  @IsUUID('4', { each: true })
  categoryIds!: string[];

  @ApiProperty({ example: 'Concert' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  eventType!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  venue!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  address!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  city!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  country!: string;

  @ApiPropertyOptional({ description: 'DTD GeoLocation — optional, but paired' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiProperty({ example: '2026-09-12T20:30:00.000Z' })
  @IsISO8601({ strict: true })
  startDateTime!: string;

  @ApiProperty({ example: '2026-09-12T23:00:00.000Z' })
  @IsISO8601({ strict: true })
  endDateTime!: string;

  @ApiProperty({ minimum: 1, description: 'Total capacity — spec §7δ' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  capacity!: number;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(10_000)
  description!: string;

  @ApiProperty({ type: [TicketTypeInputDto], description: 'DTD TicketType+ — at least one' })
  @IsArray()
  @ArrayMinSize(1, { message: 'Define at least one ticket type' })
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TicketTypeInputDto)
  ticketTypes!: TicketTypeInputDto[];
}