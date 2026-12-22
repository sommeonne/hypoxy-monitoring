/** The state of one payment. payment-service owns it; session-service keeps a copy. */
export const PaymentStatus = {
  /** The payment page is open. */
  Open: 'open',
  Paid: 'paid',
  /** The page closed without a payment, or there never was a page. */
  Expired: 'expired',
  RefundPending: 'refund_pending',
  Refunded: 'refunded',
  /** The provider refused the refund, or the bank returned it later. */
  RefundFailed: 'refund_failed',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  open: 'Waits for payment',
  paid: 'Paid',
  expired: 'Not paid',
  refund_pending: 'Refund in progress',
  refunded: 'Refunded',
  refund_failed: 'Refund failed',
};

export const PaymentProvider = { Stripe: 'stripe', Stub: 'stub' } as const;
export type PaymentProvider = (typeof PaymentProvider)[keyof typeof PaymentProvider];

export const PAYMENT_CURRENCY = 'eur';
/** Stripe needs at least 30 minutes for a page. */
export const PAGE_MS = 31 * 60 * 1000;
/** The slot stays taken a little longer than the page, so a payment at the last second fits. */
export const HOLD_MS = 33 * 60 * 1000;
