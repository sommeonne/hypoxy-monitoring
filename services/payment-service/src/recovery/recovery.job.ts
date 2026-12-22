import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { PaymentStatus } from '@hypoxy/contracts';
import { Poller } from '../common/poller';
import { Payment } from '../payments/payment.entity';
import { PaymentsService } from '../payments/payments.service';
import { ProviderService, type ActiveProvider } from '../provider/provider.service';
import { Refund, RefundState } from '../refunds/refund.entity';
import { RefundsService } from '../refunds/refunds.service';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/**
 * After the page has closed, but before the hold ends (`PAGE_MS`, `HOLD_MS`). Later than that, a
 * patient whose webhook was lost would lose the visit and get a refund.
 */
const OPEN_TOO_LONG = MINUTE / 2;
const LOOK_FOR_SESSION = HOUR;
/** A bank can return a refund about this long after it succeeded. */
const LATE_FAILURE = 30 * DAY;
const BATCH = 50;

const ago = (ms: number): Date => new Date(Date.now() - ms);

/** Finds out what a lost webhook or a lost answer did not tell us. */
@Injectable()
export class RecoveryJob extends Poller {
  constructor(
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(Refund) private readonly refunds: Repository<Refund>,
    private readonly provider: ProviderService,
    private readonly paymentsService: PaymentsService,
    private readonly refundsService: RefundsService,
  ) {
    super(MINUTE);
  }

  protected async run(): Promise<void> {
    const active = await this.provider.active();
    if (!active) return;
    await this.checkOpenPayments(active);
    await this.findLostSessions(active);
    await this.checkRefunds(active, RefundState.Pending, HOUR);
    await this.checkRefunds(active, RefundState.Succeeded, DAY);
  }

  private async checkOpenPayments(active: ActiveProvider): Promise<void> {
    const open = await this.payments.find({
      where: {
        ...active,
        status: PaymentStatus.Open,
        sessionId: Not(IsNull()),
        expiresAt: LessThan(ago(OPEN_TOO_LONG)),
      },
      order: { expiresAt: 'ASC' },
      take: BATCH,
    });
    for (const { sessionId } of open) {
      if (sessionId) await this.attempt(this.paymentsService.syncSession(sessionId));
    }
  }

  /** The provider made a page, but its answer never came. The page must not stay open. */
  private async findLostSessions(active: ActiveProvider): Promise<void> {
    const lost = await this.payments.find({
      where: {
        ...active,
        sessionId: IsNull(),
        // A payment that is being created now is not lost.
        createdAt: LessThan(ago(MINUTE)),
        expiresAt: MoreThan(ago(LOOK_FOR_SESSION)),
      },
      order: { createdAt: 'ASC' },
    });
    const [oldest] = lost;
    if (!oldest) return;
    const byId = new Map(lost.map((payment) => [payment.id, payment]));
    const from = new Date(oldest.createdAt.getTime() - MINUTE);
    for await (const session of this.provider.sessionsSince(from)) {
      const payment = byId.get(session.metadata?.paymentId ?? '');
      if (payment) await this.attempt(this.paymentsService.adopt(payment, session));
    }
  }

  private async checkRefunds(
    active: ActiveProvider,
    state: RefundState,
    everyMs: number,
  ): Promise<void> {
    const due = await this.refunds
      .createQueryBuilder('refund')
      .innerJoin(Payment, 'payment', 'payment.id = refund.paymentId')
      .where('refund.state = :state', { state })
      .andWhere('refund.providerRefundId IS NOT NULL')
      .andWhere('refund.createdAt > :oldest', { oldest: ago(LATE_FAILURE) })
      .andWhere('refund.checkedAt < :checked', { checked: ago(everyMs) })
      .andWhere('payment.provider = :provider AND payment.accountId = :accountId', active)
      .orderBy('refund.checkedAt', 'ASC')
      .take(BATCH)
      .getMany();
    for (const { providerRefundId } of due) {
      if (providerRefundId) await this.attempt(this.refundsService.sync(providerRefundId));
    }
  }

  /** One bad payment must not stop the others. */
  private async attempt(work: Promise<void>): Promise<void> {
    try {
      await work;
    } catch (error) {
      this.logger.warn({ err: error }, 'A payment could not be checked');
    }
  }
}
