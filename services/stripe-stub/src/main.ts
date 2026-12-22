import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Stripe stub',
  description: 'Answers like Stripe, for the demo and the tests. No real money.',
  defaultPort: 12111,
});
