import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole, type AdminUser, type Paginated, type UserProfile } from '@tedi/shared';
import { UsersService } from './users.service';
import { UserQueryDto } from './dto/user-query.dto';
import { RejectUserDto } from './dto/reject-user.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // Endpoint to get the user's profile
  @Get('me')
  @ApiOperation({ summary: 'The authenticated user’s profile' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.users.toProfile(await this.users.findById(user.id));
  }

  // Endpoint for an admin to get the list of users
  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'User list - administrator only' })
  findAll(@Query() query: UserQueryDto): Promise<Paginated<AdminUser>> {
    return this.users.findAll(query);
  }

  // Endpoint for an admin to get the details of a user
  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Details of one user - administrator only' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<AdminUser> {
    return this.users.findOneForAdmin(id);
  }

  // Endpoint for an admin to approve a user registration request
  @Patch(':id/approve')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Approve a pending registration (spec §4)' })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<AdminUser> {
    return this.users.approve(id, admin.id);
  }

  // Endpoint for an admin to reject a user registration request
  @Patch(':id/reject')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Reject a registration (spec §4)' })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectUserDto,
    @CurrentUser() admin: AuthenticatedUser,
  ): Promise<AdminUser> {
    return this.users.reject(id, admin.id, dto.reason);
  }
}