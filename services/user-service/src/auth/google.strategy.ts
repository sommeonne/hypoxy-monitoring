import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, type Profile } from 'passport-google-oauth20';
import { UsersService } from '../users/users.service';
import type { User } from '../users/user.entity';

export function isGoogleConfigured(config: ConfigService): boolean {
  return Boolean(
    config.get<string>('GOOGLE_CLIENT_ID') && config.get<string>('GOOGLE_CLIENT_SECRET'),
  );
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    super({
      clientID: config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: config.get<string>(
        'GOOGLE_CALLBACK_URL',
        'http://localhost/api/auth/google/callback',
      ),
      scope: ['email', 'profile'],
    });
  }

  /** Returns false for an email without an account, so the callback can explain it. */
  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): Promise<User | false> {
    const email = profile.emails?.[0]?.value;
    if (!email) return false;
    const user = await this.users.signInWithGoogle({
      googleId: profile.id,
      email,
      firstName: profile.name?.givenName ?? '',
      lastName: profile.name?.familyName ?? '',
    });
    return user ?? false;
  }
}
