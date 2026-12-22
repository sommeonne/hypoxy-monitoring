import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider } from '@hypoxy/contracts';
import Stripe from 'stripe';
import { readProviderConfig, type ProviderConfig } from './provider.config';

/** One attempt. payment-service owns the retries, because a 5xx needs a look first. */
const TIMEOUT_MS = 6_000;

/** Which payments the running configuration can work with. */
export interface ActiveProvider {
  provider: PaymentProvider;
  accountId: string;
}

/** The only place that talks to Stripe, or to the stub through the same SDK. */
@Injectable()
export class ProviderService {
  private readonly config: ProviderConfig;
  private readonly client: Stripe | null;
  private accountId: string | null = null;

  constructor(config: ConfigService) {
    this.config = readProviderConfig(config);
    this.client = createClient(this.config);
  }

  get enabled(): boolean {
    return this.client !== null;
  }

  async active(): Promise<ActiveProvider | null> {
    if (this.config.kind === 'none') return null;
    if (this.config.kind === PaymentProvider.Stub) {
      return { provider: PaymentProvider.Stub, accountId: 'stub' };
    }
    this.accountId ??= (await this.stripe.accounts.retrieveCurrent()).id;
    return { provider: PaymentProvider.Stripe, accountId: this.accountId };
  }

  createSession(
    request: Stripe.Checkout.SessionCreateParams,
    idempotencyKey: string,
  ): Promise<Stripe.Checkout.Session> {
    return this.stripe.checkout.sessions.create(request, { idempotencyKey });
  }

  session(id: string): Promise<Stripe.Checkout.Session> {
    return this.stripe.checkout.sessions.retrieve(id);
  }

  expireSession(id: string): Promise<Stripe.Checkout.Session> {
    return this.stripe.checkout.sessions.expire(id);
  }

  /** Sessions created from `from` on, the newest first. */
  sessionsSince(from: Date): AsyncIterable<Stripe.Checkout.Session> {
    const gte = Math.floor(from.getTime() / 1000);
    return this.stripe.checkout.sessions.list({ created: { gte }, limit: 100 });
  }

  createRefund(request: Stripe.RefundCreateParams, idempotencyKey: string): Promise<Stripe.Refund> {
    return this.stripe.refunds.create(request, { idempotencyKey });
  }

  refund(id: string): Promise<Stripe.Refund> {
    return this.stripe.refunds.retrieve(id);
  }

  async refundsOf(paymentIntentId: string): Promise<Stripe.Refund[]> {
    return (await this.stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 })).data;
  }

  /** Throws when the signature is wrong or too old. */
  readEvent(body: Buffer, signature: string): Stripe.Event {
    if (this.config.kind === 'none') throw new ServiceUnavailableException('Payments are off');
    return this.stripe.webhooks.constructEvent(body, signature, this.config.webhookSecret);
  }

  private get stripe(): Stripe {
    if (!this.client) throw new ServiceUnavailableException('Online payment is off');
    return this.client;
  }
}

function createClient(config: ProviderConfig): Stripe | null {
  const options = { maxNetworkRetries: 0, timeout: TIMEOUT_MS, telemetry: false };
  switch (config.kind) {
    case 'none':
      return null;
    case PaymentProvider.Stripe:
      return new Stripe(config.secretKey, options);
    case PaymentProvider.Stub:
      return new Stripe('sk_test_stub', {
        ...options,
        protocol: config.url.protocol === 'https:' ? 'https' : 'http',
        host: config.url.hostname,
        port: config.url.port || undefined,
      });
  }
}
