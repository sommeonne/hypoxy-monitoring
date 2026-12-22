import Stripe from 'stripe';

/**
 * What a failed call means for the next one:
 * - `retry`: nothing was stored for the key, or we do not know. Repeat the same request.
 * - `unclear`: a 5xx. Stripe repeats it for the same key, so first read what happened.
 * - `refused`: a repeat gives the same answer.
 */
export type FailureKind = 'retry' | 'unclear' | 'refused';

const RETRY_STATUSES = new Set([401, 403, 409, 429]);

export function failureKind(error: unknown): FailureKind {
  if (!(error instanceof Stripe.errors.StripeError)) throw error;
  const status = error.statusCode;
  if (status === undefined || RETRY_STATUSES.has(status)) return 'retry';
  return status >= 500 ? 'unclear' : 'refused';
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof Stripe.errors.StripeError ? error.code : undefined;
}
