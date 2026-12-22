import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Report Service',
  description: 'Session reports as PDF and Excel, and report emails to patients.',
  defaultPort: 3006,
});
