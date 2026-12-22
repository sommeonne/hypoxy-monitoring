import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createLoggerModule, HealthModule } from '@hypoxy/nest-common';
import { ApiController } from './api.controller';
import { ControlController } from './control.controller';
import { Idempotency } from './idempotency';
import { PageController } from './page.controller';
import { Store } from './store';
import { StubService } from './stub.service';
import { WebhookSender } from './webhook-sender';

/**
 * No roles guard: Stripe has no idea of our identity headers. nginx publishes only the payment
 * page, and Compose publishes the rest on localhost only.
 */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), createLoggerModule(), HealthModule],
  controllers: [ApiController, PageController, ControlController],
  providers: [Store, Idempotency, WebhookSender, StubService],
})
export class AppModule {}
