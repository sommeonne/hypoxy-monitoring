import { randomBytes } from 'node:crypto';

/** Everything the tests create starts with this, so leftovers are easy to recognise. */
export const E2E_PREFIX = 'E2E';

/**
 * A short random token, different on every call, in every worker and in every run.
 * Letters only: the patient search drops the letters of a query and looks for the digits
 * that are left in the phone numbers (DESIGN-02), so a token with digits can match a
 * patient it has nothing to do with.
 */
export function uniqueToken(): string {
  return Array.from(randomBytes(10), (byte) => String.fromCharCode(97 + (byte % 26))).join('');
}
