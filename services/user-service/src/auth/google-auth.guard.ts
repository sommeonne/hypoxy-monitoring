import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { isGoogleConfigured } from './google.strategy';

/** Answers 404 for the Google routes when Google sign-in is not configured. */
@Injectable()
export class GoogleEnabledGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(): boolean {
    if (!isGoogleConfigured(this.config))
      throw new NotFoundException('Google sign-in is not configured');
    return true;
  }
}

/**
 * Runs the Google OAuth flow. A failed sign-in does not throw: the controller redirects the
 * browser back to the sign-in page with a reason instead of showing raw JSON.
 */
@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  override getAuthenticateOptions(): { prompt: string; session: boolean } {
    return { prompt: 'select_account', session: false };
  }

  override handleRequest<TUser>(_error: unknown, user: TUser): TUser {
    return user;
  }
}
