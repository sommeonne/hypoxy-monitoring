import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

/**
 * Reads a secret from the environment. Outside production a missing secret falls back to a
 * development value with a warning, so `docker compose up` works without setup. In
 * production a missing secret stops the service.
 */
export function readSecret(config: ConfigService, key: string, devFallback: string): string {
  const value = config.get<string>(key);
  if (value) return value;
  if (config.get<string>('NODE_ENV') === 'production') {
    throw new Error(`${key} must be set in production`);
  }
  new Logger('Config').warn(`${key} is not set. Using an insecure development value.`);
  return devFallback;
}

export const DEV_JWT_SECRET = 'hypoxy-dev-jwt-secret-change-me';
