import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Payment Service',
  description: 'Hosted payment pages, webhooks and refunds.',
  defaultPort: 3008,
  // Stripe signs the bytes of the body, not the parsed object.
  keepRawBody: true,
});
