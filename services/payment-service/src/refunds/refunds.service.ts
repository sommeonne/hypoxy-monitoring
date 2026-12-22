import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentStatus } from '@hypoxy/contracts';
import type Stripe from 'stripe';
import { retryAt } from '../common/work-queue';
import { changeStatus, startRefund } from '../payments/changes';
import { InstallationService } from '../payments/installation.service';
import { Payment } from '../payments/payment.entity';
import { errorCode, failureKind } from '../provider/provider-error';
import { ProviderService } from '../provider/provider.service';
import { Refund, RefundState } from './refund.entity';

/** Stripe can forget a key after 24 hours. Then the same key would make a second refund. */
const KEY_LIFE_MS = 23 * 60 * 60 * 1000;

const PAYMENT_STATUS_OF: Record<RefundState, PaymentStatus> = {
  new: PaymentStatus.RefundPending,
  pending: PaymentStatus.RefundPending,
  succeeded: PaymentStatus.Refunded,
  failed: PaymentStatus.RefundFailed,
};

@Injectable()
export class RefundsService {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    @InjectRepository(Refund) private readonly repo: Repository<Refund>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    private readonly provider: ProviderService,
    private readonly installation: InstallationService,
  ) {}

  /** One full refund. A repeat does nothing, because the payment is no longer `paid`. */
  async request(bookingId: string): Promise<void> {
    await this.repo.manager.transaction(async (manager) => {
      const payment = await manager
        .getRepository(Payment)
        .findOne({ where: { bookingId }, lock: { mode: 'pessimistic_write' } });
      if (payment?.status === PaymentStatus.Paid) await startRefund(manager, payment);
    });
  }

  /** One attempt to give a new refund to the provider. */
  async send(id: string): Promise<void> {
    const refund = await this.repo.findOneByOrFail({ id });
    if (refund.state !== RefundState.New) return;
    const payment = await this.payments.findOneByOrFail({ id: refund.paymentId });
    const intentId = payment.paymentIntentId;
    if (!intentId) throw new Error(`Payment ${payment.id} has no payment intent`);

    try {
      if (refund.unclear || Date.now() - refund.keyCreatedAt.getTime() > KEY_LIFE_MS) {
        const made = (await this.provider.refundsOf(intentId)).find(
          ({ metadata }) => metadata?.refundId === refund.id,
        );
        if (made) {
          await this.apply(refund.id, made);
          return;
        }
        refund.keyNumber += 1;
        refund.keyCreatedAt = new Date();
        refund.unclear = false;
        await this.repo.update(
          { id },
          { keyNumber: refund.keyNumber, keyCreatedAt: refund.keyCreatedAt, unclear: false },
        );
      }
      const made = await this.provider.createRefund(
        {
          payment_intent: intentId,
          amount: refund.amountCents,
          metadata: {
            refundId: refund.id,
            paymentId: payment.id,
            installationId: await this.installation.id(),
          },
        },
        `refund:${refund.id}:${String(refund.keyNumber)}`,
      );
      await this.apply(refund.id, made);
    } catch (error) {
      await this.onFailure(refund, intentId, error);
    }
  }

  /** Reads the refund at the provider and applies it. */
  async sync(providerRefundId: string): Promise<void> {
    const made = await this.provider.refund(providerRefundId);
    const refund = await this.repo.findOneBy(
      made.metadata?.refundId ? { id: made.metadata.refundId } : { providerRefundId },
    );
    if (refund) await this.apply(refund.id, made);
  }

  private async onFailure(refund: Refund, intentId: string, error: unknown): Promise<void> {
    const kind = failureKind(error);
    this.logger.warn({ err: error }, `Refund ${refund.id} was not accepted (${kind})`);
    if (kind !== 'refused') {
      await this.repo.update(
        { id: refund.id },
        { nextAt: retryAt(refund.attempts), unclear: refund.unclear || kind === 'unclear' },
      );
      return;
    }
    if (errorCode(error) === 'charge_already_refunded') {
      // Somebody refunded it in the provider's dashboard. The patient has the money.
      const made = (await this.provider.refundsOf(intentId)).find(
        ({ status }) => status !== 'failed' && status !== 'canceled',
      );
      if (made) {
        await this.apply(refund.id, made);
        return;
      }
    }
    await this.change(refund.id, RefundState.Failed, {
      failureReason: errorCode(error) ?? 'refused',
    });
  }

  private apply(id: string, made: Stripe.Refund): Promise<void> {
    return this.change(id, stateOf(made.status), {
      providerRefundId: made.id,
      failureReason: made.failure_reason ?? null,
    });
  }

  /**
   * An answer that was read earlier can be applied later. So a refund never goes back from
   * `succeeded` to `pending`, and `failed` is final.
   */
  private async change(
    id: string,
    state: RefundState,
    details: Partial<Pick<Refund, 'providerRefundId' | 'failureReason'>>,
  ): Promise<void> {
    const { paymentId } = await this.repo.findOneByOrFail({ id });
    await this.repo.manager.transaction(async (manager) => {
      const lock = { mode: 'pessimistic_write' } as const;
      const payment = await manager
        .getRepository(Payment)
        .findOneOrFail({ where: { id: paymentId }, lock });
      const refunds = manager.getRepository(Refund);
      const refund = await refunds.findOneOrFail({ where: { id }, lock });
      refund.nextAt = null;
      refund.checkedAt = new Date();
      const isOlder =
        refund.state === RefundState.Failed ||
        (refund.state === RefundState.Succeeded && state !== RefundState.Failed);
      if (!isOlder) Object.assign(refund, details, { state });
      await refunds.save(refund);
      const status = PAYMENT_STATUS_OF[refund.state];
      if (payment.status !== status) await changeStatus(manager, payment, status);
    });
  }
}

function stateOf(status: string | null): RefundState {
  switch (status) {
    case 'succeeded':
      return RefundState.Succeeded;
    case 'failed':
    case 'canceled':
      return RefundState.Failed;
    default:
      // `pending`, `requires_action`, or a state that Stripe adds later.
      return RefundState.Pending;
  }
}
