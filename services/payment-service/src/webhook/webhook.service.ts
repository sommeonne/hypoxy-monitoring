import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Stripe from 'stripe';
import { InstallationService } from '../payments/installation.service';
import { PaymentsService } from '../payments/payments.service';
import { ProviderService } from '../provider/provider.service';
import { RefundsService } from '../refunds/refunds.service';
import { EventResult, WebhookEvent } from './webhook-event.entity';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    @InjectRepository(WebhookEvent) private readonly repo: Repository<WebhookEvent>,
    private readonly provider: ProviderService,
    private readonly installation: InstallationService,
    private readonly payments: PaymentsService,
    private readonly refunds: RefundsService,
  ) {}

  /** Only checks and stores. Stripe wants a fast answer and repeats an event without one. */
  async receive(body: Buffer | undefined, signature: string | undefined): Promise<void> {
    const event = this.verified(body, signature);
    const subject = subjectOf(event);
    const isOurs = subject?.installationId === (await this.installation.id());
    await this.repo
      .createQueryBuilder()
      .insert()
      .values({
        id: event.id,
        type: event.type,
        objectId: subject?.id ?? null,
        result: isOurs ? EventResult.Waiting : EventResult.Ignored,
        nextAt: isOurs ? new Date() : null,
      })
      .orIgnore()
      .execute();
  }

  /** The event only says where to look. The state comes from the provider. */
  async process(event: WebhookEvent): Promise<void> {
    if (event.objectId) {
      if (event.type.startsWith('checkout.session.')) {
        await this.payments.syncSession(event.objectId);
      } else {
        await this.refunds.sync(event.objectId);
      }
    }
    await this.repo.update({ id: event.id }, { result: EventResult.Done, nextAt: null });
  }

  private verified(body: Buffer | undefined, signature: string | undefined): Stripe.Event {
    if (!body || !signature) throw new BadRequestException('The signature is missing');
    let event: Stripe.Event;
    try {
      event = this.provider.readEvent(body, signature);
    } catch (error) {
      if (!(error instanceof Stripe.errors.StripeSignatureVerificationError)) throw error;
      this.logger.warn('A webhook with a wrong signature was refused');
      throw new BadRequestException('The signature is not valid');
    }
    if (event.livemode) throw new BadRequestException('Live events are not accepted');
    return event;
  }
}

/** Null for an event that we do not use. */
function subjectOf(event: Stripe.Event): { id: string; installationId?: string } | null {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.expired':
    case 'refund.created':
    case 'refund.updated':
    case 'refund.failed': {
      const { id, metadata } = event.data.object;
      return { id, installationId: metadata?.installationId };
    }
    default:
      return null;
  }
}
