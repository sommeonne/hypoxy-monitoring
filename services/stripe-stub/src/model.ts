import { randomBytes } from 'node:crypto';

export type Metadata = Record<string, string>;

/** The fields of Stripe's objects that payment-service reads. Names and shapes are Stripe's. */
export interface StubSession {
  id: string;
  object: 'checkout.session';
  livemode: false;
  mode: 'payment';
  created: number;
  expires_at: number;
  status: 'open' | 'complete' | 'expired';
  payment_status: 'unpaid' | 'paid';
  amount_total: number;
  currency: string;
  payment_intent: string | null;
  metadata: Metadata;
  success_url: string;
  cancel_url: string | null;
  url: string | null;
}

export interface StubIntent {
  id: string;
  object: 'payment_intent';
  livemode: false;
  created: number;
  amount: number;
  amount_received: number;
  currency: string;
  status: 'succeeded';
  metadata: Metadata;
}

export type RefundStatus = 'pending' | 'succeeded' | 'failed';

export interface StubRefund {
  id: string;
  object: 'refund';
  created: number;
  amount: number;
  currency: string;
  payment_intent: string;
  status: RefundStatus;
  failure_reason?: string;
  metadata: Metadata;
}

export type StubObject = StubSession | StubRefund;

export type EventType =
  | 'checkout.session.completed'
  | 'checkout.session.expired'
  | 'refund.created'
  | 'refund.updated'
  | 'refund.failed';

export interface StubEvent {
  id: string;
  object: 'event';
  api_version: string;
  created: number;
  livemode: false;
  type: EventType;
  data: { object: StubObject };
}

/** `held` waits for a release, `dropped` is never sent, `failed` used up its retries. */
export type DeliveryState = 'pending' | 'delivered' | 'failed' | 'held' | 'dropped';

export interface StoredEvent {
  event: StubEvent;
  state: DeliveryState;
  attempts: number;
}

/** What the page and the completed payment need, but Stripe does not return. */
export interface SessionExtras {
  description: string;
  intentMetadata: Metadata;
}

export const nowSeconds = (): number => Math.floor(Date.now() / 1000);

export const newId = (prefix: string): string => `${prefix}_${randomBytes(12).toString('hex')}`;
