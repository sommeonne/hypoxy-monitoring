import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Analysis Service',
  description: 'Checks live readings against critical limits and writes session conclusions.',
  defaultPort: 3003,
});
