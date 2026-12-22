import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentStatus, type PaymentStateAnswer, type PaymentStateInput } from '@hypoxy/contracts';
import { SERVICE_IDENTITY, ServiceClient, serviceUrl } from '@hypoxy/nest-common';
import { Poller } from '../common/poller';
import { claimNext, retryAt } from '../common/work-queue';
import { RefundsService } from '../refunds/refunds.service';
import { OutboxMessage } from './outbox.entity';

/** The messages of one booking go in their order: a later one waits for the earlier ones. */
const FIRST_OF_ITS_BOOKING = `NOT EXISTS (SELECT 1 FROM "outbox" earlier
  WHERE earlier."bookingId" = item."bookingId" AND earlier."id" < item."id"
    AND earlier."nextAt" IS NOT NULL)`;

/** Tells session-service about each payment change, until it answers. */
@Injectable()
export class OutboxWorker extends Poller {
  constructor(
    @InjectRepository(OutboxMessage) private readonly repo: Repository<OutboxMessage>,
    private readonly client: ServiceClient,
    private readonly refunds: RefundsService,
    private readonly config: ConfigService,
  ) {
    super(500);
  }

  protected async run(): Promise<void> {
    const next = (): Promise<string | null> =>
      claimNext(this.repo.manager, 'outbox', FIRST_OF_ITS_BOOKING);
    for (let id = await next(); id; id = await next()) await this.deliver(id);
  }

  private async deliver(id: string): Promise<void> {
    const message = await this.repo.findOneByOrFail({ id });
    const input: PaymentStateInput = { paymentId: message.paymentId, status: message.status };
    try {
      const { accepted } = await this.client.post<PaymentStateAnswer>(
        serviceUrl(this.config, 'SESSION_SERVICE_URL'),
        `/internal/bookings/${message.bookingId}/payment-state`,
        SERVICE_IDENTITY,
        input,
      );
      // Before the message is done: after a crash here the same answer comes again.
      if (!accepted && message.status === PaymentStatus.Paid) {
        await this.refunds.request(message.bookingId);
      }
      await this.repo.update({ id }, { nextAt: null });
    } catch (error) {
      this.logger.warn({ err: error }, `Outbox message ${id} waits for another attempt`);
      await this.repo.update({ id }, { nextAt: retryAt(message.attempts) });
    }
  }
}
