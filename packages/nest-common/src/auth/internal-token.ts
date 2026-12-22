import { timingSafeEqual } from 'node:crypto';

/** Header with the shared secret that only the gateway and the services know. */
export const INTERNAL_TOKEN_HEADER = 'x-internal-token';
const DEV_INTERNAL_TOKEN = 'hypoxy-dev-internal-token';

/**
 * The services trust the identity headers, so they also need proof that the caller is the
 * gateway or another service, and not a client that reached a service port directly.
 */
export function internalToken(env: NodeJS.ProcessEnv = process.env): string {
  const token = env.INTERNAL_API_TOKEN;
  if (token) return token;
  if (env.NODE_ENV === 'production')
    throw new Error('INTERNAL_API_TOKEN must be set in production');
  return DEV_INTERNAL_TOKEN;
}

export function isInternalTokenValid(
  received: string | string[] | undefined,
  expected = internalToken(),
): boolean {
  if (typeof received !== 'string') return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
