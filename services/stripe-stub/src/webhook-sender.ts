import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { newId, nowSeconds, type EventType, type StoredEvent, type StubObject } from './model';
import { Store } from './store';

export type SendMode = 'normal' | 'drop' | 'hold';

const RETRY_AFTER_MS = [1_000, 5_000, 30_000];
const TIMEOUT_MS = 10_000;

/** Signs events as Stripe does and sends them to payment-service. */
@Injectable()
export class WebhookSender implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(WebhookSender.name);
  private readonly url: string;
  private readonly secret: string;
  private readonly timers = new Set<NodeJS.Timeout>();
  /** Only its webhook helper is used. The key is not a real one. */
  private readonly stripe = new Stripe('sk_test_stub');
  mode: SendMode = 'normal';

  constructor(
    config: ConfigService,
    private readonly store: Store,
  ) {
    this.url = config.getOrThrow<string>('STUB_WEBHOOK_URL');
    this.secret = config.getOrThrow<string>('STUB_WEBHOOK_SECRET');
  }

  /** Continues with what a restart interrupted. */
  onApplicationBootstrap(): void {
    for (const stored of this.store.data.events) {
      if (stored.state === 'pending') this.schedule(stored, RETRY_AFTER_MS[0] ?? 0);
    }
  }

  onApplicationShutdown(): void {
    for (const timer of this.timers) clearTimeout(timer);
  }

  /** Records the event, and sends it unless the mode says otherwise. */
  emit(type: EventType, object: StubObject): void {
    const stored: StoredEvent = {
      event: {
        id: newId('evt'),
        object: 'event',
        api_version: Stripe.API_VERSION,
        created: nowSeconds(),
        livemode: false,
        type,
        // A copy: an event shows the object as it was at that moment.
        data: { object: structuredClone(object) },
      },
      state: this.mode === 'normal' ? 'pending' : this.mode === 'hold' ? 'held' : 'dropped',
      attempts: 0,
    };
    this.store.data.events.push(stored);
    if (stored.state === 'pending') this.schedule(stored, 0);
  }

  /** Sends the held events one after the other, so that the order is kept. */
  async release(order: 'sent' | 'reversed'): Promise<number> {
    const held = this.store.data.events.filter(({ state }) => state === 'held');
    if (order === 'reversed') held.reverse();
    for (const stored of held) await this.send(stored);
    return held.length;
  }

  async resend(id: string): Promise<StoredEvent | null> {
    const stored = this.store.data.events.find(({ event }) => event.id === id);
    if (!stored) return null;
    await this.send(stored);
    return stored;
  }

  private schedule(stored: StoredEvent, delayMs: number): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      void this.send(stored);
    }, delayMs);
    this.timers.add(timer);
  }

  private async send(stored: StoredEvent): Promise<void> {
    stored.attempts += 1;
    const payload = JSON.stringify(stored.event);
    const signature = this.stripe.webhooks.generateTestHeaderString({
      payload,
      secret: this.secret,
    });
    let ok = false;
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature },
        body: payload,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      ok = response.ok;
      if (!ok) this.logger.warn(`${stored.event.type} was answered ${String(response.status)}`);
    } catch (error) {
      this.logger.warn({ err: error }, `${stored.event.type} was not delivered`);
    }
    const retryAfter = RETRY_AFTER_MS[stored.attempts - 1];
    stored.state = ok ? 'delivered' : retryAfter === undefined ? 'failed' : 'pending';
    if (stored.state === 'pending') this.schedule(stored, retryAfter ?? 0);
    this.store.save();
  }
}
