import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { RefreshToken } from './entities/refresh-token.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';

type ExpiresIn = NonNullable<JwtSignOptions['expiresIn']>;

// Function to parse JWT_EXPIRES_IN from env so that a malformed value fails at boot with a clear message
// before the first attempt
function parseExpiresIn(raw: string): ExpiresIn {
  if (/^\d+$/.test(raw)) {
    return Number(raw) as ExpiresIn; // bare number = seconds
  }
  if (/^\d+(\.\d+)?\s?(ms|s|m|h|d|w|y)$/i.test(raw)) {
    return raw as ExpiresIn;
  }
  throw new Error(
    `Invalid JWT_EXPIRES_IN value "${raw}". Use a number of seconds, or a duration such as "15m", "1d", "2h".`,
  );
}

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([RefreshToken]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: parseExpiresIn(config.get<string>('JWT_EXPIRES_IN') ?? '1d'),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService, JwtModule, PassportModule],
})
export class AuthModule {}