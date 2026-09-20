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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { ContactOption, MessageView, Paginated, UnreadCount } from '@tedi/shared';
import { MessagesService } from './messages.service';
import { MessageQueryDto, ReplyMessageDto, SendMessageDto } from './dto/message.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

// We need authentication in every route, as guests cannot send or receive a message
@ApiTags('messages')
@ApiBearerAuth()
@Controller('messages')
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  // Endpoint for a user to check his inbox
  @Get('inbox')
  @ApiOperation({ summary: 'Εισερχόμενα' })
  inbox(
    @Query() query: MessageQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Paginated<MessageView>> {
    return this.messages.inbox(user, query.page, query.limit, query.unreadOnly);
  }

  // Endpoint for a user to check his sent messages
  @Get('sent')
  @ApiOperation({ summary: 'Απεσταλμένα' })
  sent(
    @Query() query: PaginationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Paginated<MessageView>> {
    return this.messages.sent(user, query.page, query.limit);
  }

  // Endpoint for a user to see how many unread messages he has
  @Get('unread-count')
  @ApiOperation({ summary: 'Unread indicator for the navigation bar' })
  unreadCount(@CurrentUser() user: AuthenticatedUser): Promise<UnreadCount> {
    return this.messages.unreadCount(user);
  }

  // Endpoint for a user to see which contacts can he send a message to, derived from bookings
  @Get('contacts')
  @ApiOperation({ summary: 'Users this account may message, derived from bookings' })
  contacts(@CurrentUser() user: AuthenticatedUser): Promise<ContactOption[]> {
    return this.messages.contacts(user);
  }

  // Endpoint for a user to start a conversation about an event
  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Start a conversation about an event' })
  @ApiResponse({ status: 403, description: 'No booking relationship for this event' })
  send(
    @Body() dto: SendMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageView> {
    return this.messages.send(dto, user);
  }

  // Endpoint for a user to reply within an existing conversation
  @Post(':id/reply')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Reply within an existing conversation' })
  reply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplyMessageDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageView> {
    return this.messages.reply(id, dto.body, user);
  }

  // Endpoint for a user to see the whole conversation
  @Get(':id/thread')
  @ApiOperation({ summary: 'The whole conversation, oldest first' })
  thread(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageView[]> {
    return this.messages.thread(id, user);
  }

  // Endpoint for a user to read a message and mark it as read for the recipient
  @Get(':id')
  @ApiOperation({ summary: 'Read a message (marks it read for the recipient)' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageView> {
    return this.messages.findOne(id, user);
  }

  // Endpoint for a user to mark a message as read without opening it
  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark as read without opening' })
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageView> {
    return this.messages.markRead(id, user);
  }

  // Endpoint for a user to delete his own message
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove from your own folder' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ deleted: true }> {
    return this.messages.remove(id, user);
  }
}