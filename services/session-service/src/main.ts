import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Session Service',
  description: 'Hypoxia sessions: start, live state, auto-end, summary and notes.',
  defaultPort: 3005,
});
