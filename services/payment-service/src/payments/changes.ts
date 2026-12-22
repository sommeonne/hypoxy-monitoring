import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { PaymentStatus } from '@hypoxy/contracts';
import { OutboxMessage } from '../outbox/outbox.entity';
import { Refund, RefundState } from '../refunds/refund.entity';
import { Payment } from './payment.entity';

/** Saves the payment with its new state and the message about it. The caller holds the row lock. */
export async function changeStatus(
  manager: EntityManager,
  payment: Payment,
  status: PaymentStatus,
): Promise<void> {
  payment.status = status;
  await manager.getRepository(Payment).save(payment);
  await manager.getRepository(OutboxMessage).insert({
    bookingId: payment.bookingId,
    paymentId: payment.id,
    status,
    nextAt: new Date(),
  });
}

/** Starts the refund of everything that was paid. The caller holds the row lock. */
export async function startRefund(manager: EntityManager, payment: Payment): Promise<void> {
  const now = new Date();
  await manager.getRepository(Refund).insert({
    id: randomUUID(),
    paymentId: payment.id,
    providerRefundId: null,
    amountCents: payment.paidCents,
    state: RefundState.New,
    failureReason: null,
    keyCreatedAt: now,
    nextAt: now,
    checkedAt: null,
  });
  await changeStatus(manager, payment, PaymentStatus.RefundPending);
}
