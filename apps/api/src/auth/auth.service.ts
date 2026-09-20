import { Injectable, Logger, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { UserStatus, type AuthTokens } from '@tedi/shared';
import { RefreshToken } from './entities/refresh-token.entity';
import { UsersService } from '../users/users.service';
import type { JwtPayload } from '../common/interfaces/jwt-payload.interface';
import type { LoginDto } from './dto/login.dto';

const REFRESH_TOKEN_BYTES = 48;
const REFRESH_TOKEN_DAYS = 7;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken) private readonly refreshTokens: Repository<RefreshToken>,
  ) {}

  // Login function
  async login(dto: LoginDto, ip?: string): Promise<AuthTokens> {
    // Find the user from his username
    const user = await this.users.findByUsernameWithPassword(dto.username);

    // Sample hash to ensure same work for "no such user" and "wrong password" to avoid enumerating users
    const hash = user?.passwordHash ?? '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
    const passwordMatches = await bcrypt.compare(dto.password, hash);

    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Incorrect username or password');
    }

    // Check if the user registration is still pending
    if (user.status === UserStatus.PENDING) {
      throw new ForbiddenException(
        'Your registration is still awaiting approval by the administrator.',
      );
    }
    // Check if the user was rejected
    if (user.status === UserStatus.REJECTED) {
      throw new ForbiddenException(
        user.rejectionReason
          ? `Your registration was rejected: ${user.rejectionReason}`
          : 'Your registration was rejected by the administrator.',
      );
    }

    // Record and print that the user logged in
    await this.users.recordLogin(user.id);
    this.logger.log(`Login: ${user.username}`);

    // Issue tokens (access and refresh) to the user
    return this.issueTokens(user.id, user.username, user.role, ip);
  }

  // Refresh token function
  async refresh(rawToken: string, ip?: string): Promise<AuthTokens> {
    // Hash the existing token and query the db for the hash result
    const tokenHash = this.hashToken(rawToken);
    const stored = await this.refreshTokens.findOne({
      where: { tokenHash },
      relations: { user: true },
    });

    // Check if the token is valid
    if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    // Check if the user is approved
    if (stored.user.status !== UserStatus.APPROVED) {
      throw new ForbiddenException('This account is no longer approved');
    }

    // Mark the existing token as used in the db
    stored.revokedAt = new Date();
    await this.refreshTokens.save(stored);

    // Update the tokens (access and refresh)
    return this.issueTokens(stored.user.id, stored.user.username, stored.user.role, ip);
  }

  // Logout function
  async logout(rawToken: string): Promise<{ success: true }> {
    // Mark the refresh token as used since we log out
    await this.refreshTokens.update(
      { tokenHash: this.hashToken(rawToken) },
      { revokedAt: new Date() },
    );
    return { success: true };
  }

  // Function to issue tokens (access and refresh)
  private async issueTokens(
    userId: string,
    username: string,
    role: JwtPayload['role'],
    ip?: string,
  ): Promise<AuthTokens> {
    // Set the payload and sign it
    const payload: JwtPayload = { sub: userId, username, role };
    const accessToken = await this.jwt.signAsync(payload);

    // Random bytes to ensure randomness
    const rawRefresh = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    // Calculate the expiry date
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

    // Hash the refresh bytes and save them in the db as the refresh token
    await this.refreshTokens.save(
      this.refreshTokens.create({
        tokenHash: this.hashToken(rawRefresh),
        userId,
        expiresAt,
        createdByIp: ip ?? null,
      }),
    );

    // Delete any expired tokens
    await this.refreshTokens.delete({ expiresAt: LessThan(new Date()) });

    // Find the user and sanitize him by returning only non-sensitive info, along with access token and raw refresh token
    const user = await this.users.findById(userId);
    return { accessToken, refreshToken: rawRefresh, user: this.users.toProfile(user) };
  }

  // Use of sha-256 to hash
  private hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }
}