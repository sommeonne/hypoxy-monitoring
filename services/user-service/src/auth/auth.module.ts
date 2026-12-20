import { Module, type Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { DEV_JWT_SECRET, readSecret } from '@hypoxy/nest-common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RegistrationService } from './registration.service';
import { GoogleStrategy, isGoogleConfigured } from './google.strategy';
import { GoogleAuthGuard, GoogleEnabledGuard } from './google-auth.guard';
import { UsersModule } from '../users/users.module';
import { UsersService } from '../users/users.service';

const UNIT_SECONDS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };

/** Reads `90`, `30m`, `12h` or `7d` as seconds. Falls back to 12 hours. */
export function durationToSeconds(value: string): number {
  const match = /^(\d+)\s*([smhd]?)$/.exec(value.trim());
  if (!match) return 12 * 3600;
  const unit = match[2] === '' || match[2] === undefined ? 's' : match[2];
  return Number(match[1]) * (UNIT_SECONDS[unit] ?? 1);
}

/** Registers the Google strategy only when the credentials exist, so the service starts without them. */
const googleStrategyProvider: Provider = {
  provide: GoogleStrategy,
  inject: [ConfigService, UsersService],
  useFactory: (config: ConfigService, users: UsersService) =>
    isGoogleConfigured(config) ? new GoogleStrategy(config, users) : null,
};

@Module({
  imports: [
    PassportModule.register({ session: false }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: readSecret(config, 'JWT_SECRET', DEV_JWT_SECRET),
        signOptions: { expiresIn: durationToSeconds(config.get<string>('JWT_EXPIRES_IN', '12h')) },
      }),
    }),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    RegistrationService,
    googleStrategyProvider,
    GoogleEnabledGuard,
    GoogleAuthGuard,
  ],
})
export class AuthModule {}
