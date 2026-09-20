// apps/api/src/auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { UserStatus } from '@tedi/shared';
import { User } from '../../users/entities/user.entity';
import type { AuthenticatedUser, JwtPayload } from '../../common/interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Function to validate a user on every request so that rejecting or suspending
  // an account takes effect immediately instead of when the token happens to expire
  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    // Find the user and check if he is approved
    const user = await this.users.findOne({
      where: { id: payload.sub },
      select: { id: true, username: true, role: true, status: true },
    });

    if (!user) {
      throw new UnauthorizedException('Account no longer exists');
    }
    if (user.status !== UserStatus.APPROVED) {
      throw new UnauthorizedException('Account is not approved by the administrator');
    }

    // Return the user object
    return { id: user.id, username: user.username, role: user.role };
  }
}