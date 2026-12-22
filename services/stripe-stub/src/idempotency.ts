import { Injectable } from '@nestjs/common';
import { nowSeconds } from './model';
import { Store } from './store';
import { StripeError } from './stripe-error';

export interface Answer {
  status: number;
  body: unknown;
}

/**
 * Stripe's rule for the `Idempotency-Key` header: the first answer is stored, also a 500, and
 * repeated for the same key. The same key with other parameters is an error.
 */
@Injectable()
export class Idempotency {
  constructor(private readonly store: Store) {}

  run(key: string | undefined, route: string, params: unknown, work: () => Answer): Answer {
    if (!key) return work();
    const fingerprint = `${route} ${JSON.stringify(params)}`;
    const stored = this.store.data.answers[key];
    if (stored) {
      if (stored.fingerprint === fingerprint) return { status: stored.status, body: stored.body };
      throw new StripeError(
        400,
        'idempotency_error',
        'Keys for idempotent requests can only be used with the same parameters they were first used with.',
      );
    }
    const answer = work();
    // A copy: the object behind the answer changes later, the stored answer must not.
    this.store.data.answers[key] = {
      ...structuredClone(answer),
      fingerprint,
      created: nowSeconds(),
    };
    this.store.save();
    return answer;
  }
}
