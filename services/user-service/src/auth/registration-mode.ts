import type { ConfigService } from '@nestjs/config';
import { RegistrationMode, isDemoMode } from '@hypoxy/contracts';
import { isGoogleConfigured } from './google.strategy';

/**
 * Patients may register only when they can sign in again later: with Google, which also
 * proves the email. A demo server without Google lets anyone register with any email.
 */
export function registrationMode(config: ConfigService): RegistrationMode {
  if (isGoogleConfigured(config)) return RegistrationMode.Google;
  if (isDemoMode({ DEMO_MODE: config.get<string>('DEMO_MODE') })) return RegistrationMode.Open;
  return RegistrationMode.Closed;
}
