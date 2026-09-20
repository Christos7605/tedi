import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

// Checks regarding the messages recipient ids, event id, subject and body
export class SendMessageDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  recipientId!: string;

  @ApiProperty({ format: 'uuid', description: 'The event this conversation concerns' })
  @IsUUID('4')
  eventId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  subject!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;
}

// Checks regarding the message reply
export class ReplyMessageDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;
}

// Checks regarding the inbox's unread messages
export class MessageQueryDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Restrict the inbox to unread messages' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  unreadOnly?: boolean;
}