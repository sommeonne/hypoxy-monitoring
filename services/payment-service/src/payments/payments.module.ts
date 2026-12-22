import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxMessage } from '../outbox/outbox.entity';
import { OutboxWorker } from '../outbox/outbox.worker';
import { ProviderService } from '../provider/provider.service';
import { RecoveryJob } from '../recovery/recovery.job';
import { Refund } from '../refunds/refund.entity';
import { RefundsService } from '../refunds/refunds.service';
import { RefundWorker } from '../refunds/refund.worker';
import { WebhookEvent } from '../webhook/webhook-event.entity';
import { WebhookController } from '../webhook/webhook.controller';
import { WebhookService } from '../webhook/webhook.service';
import { WebhookWorker } from '../webhook/webhook.worker';
import { Installation } from './installation.entity';
import { InstallationService } from './installation.service';
import { InternalController } from './internal.controller';
import { Payment } from './payment.entity';
import { PaymentsService } from './payments.service';

export const PAYMENT_ENTITIES = [Payment, Installation, Refund, OutboxMessage, WebhookEvent];

@Module({
  imports: [TypeOrmModule.forFeature(PAYMENT_ENTITIES)],
  controllers: [InternalController, WebhookController],
  providers: [
    ProviderService,
    InstallationService,
    PaymentsService,
    RefundsService,
    WebhookService,
    WebhookWorker,
    OutboxWorker,
    RefundWorker,
    RecoveryJob,
  ],
})
export class PaymentsModule {}
