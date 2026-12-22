import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Poller } from '../common/poller';
import { claimNext, retryAt } from '../common/work-queue';
import { WebhookEvent } from './webhook-event.entity';
import { WebhookService } from './webhook.service';

@Injectable()
export class WebhookWorker extends Poller {
  constructor(
    @InjectRepository(WebhookEvent) private readonly repo: Repository<WebhookEvent>,
    private readonly webhooks: WebhookService,
  ) {
    super(500);
  }

  protected async run(): Promise<void> {
    const next = (): Promise<string | null> => claimNext(this.repo.manager, 'webhook_events');
    for (let id = await next(); id; id = await next()) {
      const event = await this.repo.findOneByOrFail({ id });
      try {
        await this.webhooks.process(event);
      } catch (error) {
        this.logger.warn({ err: error }, `Event ${id} waits for another attempt`);
        await this.repo.update({ id }, { nextAt: retryAt(event.attempts) });
      }
    }
  }
}
