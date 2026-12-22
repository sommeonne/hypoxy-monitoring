import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  newId,
  nowSeconds,
  type Metadata,
  type RefundStatus,
  type StubIntent,
  type StubRefund,
  type StubSession,
} from './model';
import { Store } from './store';
import { invalid, missing } from './stripe-error';
import { WebhookSender } from './webhook-sender';

const MIN_PAGE_SECONDS = 30 * 60;
const MAX_PAGE_SECONDS = 24 * 60 * 60;
const EXPIRE_EVERY_MS = 2_000;

export interface NewSession {
  amount: number;
  currency: string;
  description: string;
  expiresAt: number;
  successUrl: string;
  cancelUrl: string | null;
  metadata: Metadata;
  intentMetadata: Metadata;
}

/** Sessions, payments and refunds with Stripe's rules. */
@Injectable()
export class StubService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly publicUrl: string;
  private timer: NodeJS.Timeout | undefined;
  /** The result of the next refund, set by a test. */
  nextRefund: RefundStatus = 'succeeded';

  constructor(
    config: ConfigService,
    private readonly store: Store,
    private readonly webhooks: WebhookSender,
  ) {
    this.publicUrl = config.get<string>('STUB_PUBLIC_URL', 'http://localhost');
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => {
      this.expireOld();
    }, EXPIRE_EVERY_MS);
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  createSession(input: NewSession): StubSession {
    const left = input.expiresAt - nowSeconds();
    if (left < MIN_PAGE_SECONDS || left > MAX_PAGE_SECONDS) {
      throw invalid(
        'The `expires_at` timestamp must be between 30 minutes and 24 hours from Checkout Session creation.',
      );
    }
    const id = newId('cs_test');
    const session: StubSession = {
      id,
      object: 'checkout.session',
      livemode: false,
      mode: 'payment',
      created: nowSeconds(),
      expires_at: input.expiresAt,
      status: 'open',
      payment_status: 'unpaid',
      amount_total: input.amount,
      currency: input.currency,
      payment_intent: null,
      metadata: input.metadata,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      url: `${this.publicUrl}/demo-pay/${id}`,
    };
    this.store.data.sessions[id] = session;
    this.store.data.extras[id] = {
      description: input.description,
      intentMetadata: input.intentMetadata,
    };
    this.store.save();
    return session;
  }

  session(id: string): StubSession {
    const session = this.store.data.sessions[id];
    if (!session) throw missing('checkout.session', id);
    return session;
  }

  description(id: string): string {
    return this.store.data.extras[id]?.description ?? '';
  }

  /** Newest first, as Stripe lists. */
  sessions(createdFrom: number): StubSession[] {
    return Object.values(this.store.data.sessions)
      .filter((session) => session.created >= createdFrom)
      .reverse()
      .sort((a, b) => b.created - a.created);
  }

  expireSession(id: string): StubSession {
    const session = this.session(id);
    if (session.status !== 'open') {
      throw invalid(
        `Only Checkout Sessions with a status in ["open"] can be expired. This Checkout Session has a status of ${session.status}.`,
      );
    }
    session.status = 'expired';
    session.url = null;
    this.webhooks.emit('checkout.session.expired', session);
    this.store.save();
    return session;
  }

  /** The patient presses "Pay". A test can pay another amount than the page asks for. */
  pay(id: string, amount?: number): StubSession {
    this.expireOld();
    const session = this.session(id);
    if (session.status !== 'open') throw invalid(`This session is ${session.status}.`);
    const paid = amount ?? session.amount_total;
    const intent: StubIntent = {
      id: newId('pi'),
      object: 'payment_intent',
      livemode: false,
      created: nowSeconds(),
      amount: paid,
      amount_received: paid,
      currency: session.currency,
      status: 'succeeded',
      metadata: this.store.data.extras[id]?.intentMetadata ?? {},
    };
    this.store.data.intents[intent.id] = intent;
    session.amount_total = paid;
    session.payment_intent = intent.id;
    session.status = 'complete';
    session.payment_status = 'paid';
    session.url = null;
    this.webhooks.emit('checkout.session.completed', session);
    this.store.save();
    return session;
  }

  intent(id: string): StubIntent {
    const intent = this.store.data.intents[id];
    if (!intent) throw missing('payment_intent', id);
    return intent;
  }

  createRefund(intentId: string, amount: number | undefined, metadata: Metadata): StubRefund {
    const intent = this.intent(intentId);
    const refunded = this.refunds(intentId)
      .filter(({ status }) => status !== 'failed')
      .reduce((sum, refund) => sum + refund.amount, 0);
    const remaining = intent.amount_received - refunded;
    if (remaining <= 0) {
      throw invalid('The payment has already been refunded.', 'charge_already_refunded');
    }
    if (amount !== undefined && amount > remaining) {
      throw invalid(
        `Refund amount (${String(amount)}) is greater than unrefunded amount on charge (${String(remaining)})`,
        'amount_too_large',
      );
    }
    const status = this.nextRefund;
    this.nextRefund = 'succeeded';
    const refund: StubRefund = {
      id: newId('re'),
      object: 'refund',
      created: nowSeconds(),
      amount: amount ?? remaining,
      currency: intent.currency,
      payment_intent: intentId,
      status,
      ...(status === 'failed' ? { failure_reason: 'declined' } : {}),
      metadata,
    };
    this.store.data.refunds[refund.id] = refund;
    this.webhooks.emit('refund.created', refund);
    this.store.save();
    return refund;
  }

  refund(id: string): StubRefund {
    const refund = this.store.data.refunds[id];
    if (!refund) throw missing('refund', id);
    return refund;
  }

  /** The refunds of one payment, newest first. */
  refunds(intentId: string): StubRefund[] {
    return Object.values(this.store.data.refunds)
      .filter((refund) => refund.payment_intent === intentId)
      .reverse();
  }

  /** The bank finishes a pending refund, or returns one that looked successful. */
  settleRefund(id: string, status: 'succeeded' | 'failed'): StubRefund {
    const refund = this.refund(id);
    refund.status = status;
    if (status === 'failed') refund.failure_reason = 'expired_or_canceled_card';
    this.webhooks.emit(status === 'failed' ? 'refund.failed' : 'refund.updated', refund);
    this.store.save();
    return refund;
  }

  private expireOld(): void {
    const now = nowSeconds();
    for (const session of Object.values(this.store.data.sessions)) {
      if (session.status === 'open' && session.expires_at <= now) this.expireSession(session.id);
    }
  }
}
