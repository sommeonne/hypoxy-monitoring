import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Alert Service',
  description: 'Stores critical alerts from the analysis stream and notifies the doctor.',
  defaultPort: 3004,
});
