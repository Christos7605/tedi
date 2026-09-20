// apps/api/src/auth/auth.controller.ts
import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  AuthTokens,
  RegistrationResult,
  UsernameAvailability,
} from '@tedi/shared';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from '../users/dto/register.dto';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  // Endpoint for a user to register
  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a new account (pending admin approval)' })
  @ApiResponse({ status: 409, description: 'Username, email, or ΑΦΜ already in use' })
  register(@Body() dto: RegisterDto): Promise<RegistrationResult> {
    return this.users.register(dto);
  }

  // Endpoint for a user to log in
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Authenticate and receive a JWT' })
  @ApiResponse({ status: 403, description: 'Registration pending or rejected' })
  login(@Body() dto: LoginDto, @Ip() ip: string): Promise<AuthTokens> {
    return this.auth.login(dto, ip);
  }

  // Endpoint for a user to get his token refreshed
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange a refresh token for a new access token' })
  refresh(@Body() dto: RefreshDto, @Ip() ip: string): Promise<AuthTokens> {
    return this.auth.refresh(dto.refreshToken, ip);
  }

  // Endpoint for a user to logout
  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke a refresh token' })
  logout(@Body() dto: RefreshDto): Promise<{ success: true }> {
    return this.auth.logout(dto.refreshToken);
  }

  // Endpoint to check if a username is available live
  @Public()
  @Get('username-available')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Check whether a username is free' })
  async usernameAvailable(@Query('username') username: string): Promise<UsernameAvailability> {
    return { username, available: await this.users.isUsernameAvailable(username) };
  }
}