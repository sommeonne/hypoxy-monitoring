import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Poller } from '../common/poller';
import { claimNext } from '../common/work-queue';
import { ProviderService } from '../provider/provider.service';
import { Refund } from './refund.entity';
import { RefundsService } from './refunds.service';

@Injectable()
export class RefundWorker extends Poller {
  constructor(
    @InjectRepository(Refund) private readonly repo: Repository<Refund>,
    private readonly refunds: RefundsService,
    private readonly provider: ProviderService,
  ) {
    super(1_000);
  }

  protected async run(): Promise<void> {
    const active = await this.provider.active();
    if (!active) return;
    // The refund of a payment that another provider took waits for that provider.
    const condition = `EXISTS (SELECT 1 FROM "payments" p WHERE p."id" = item."paymentId"
      AND p."provider"::text = $1 AND p."accountId" = $2)`;
    const next = (): Promise<string | null> =>
      claimNext(this.repo.manager, 'refunds', condition, [active.provider, active.accountId]);
    for (let id = await next(); id; id = await next()) await this.refunds.send(id);
  }
}
