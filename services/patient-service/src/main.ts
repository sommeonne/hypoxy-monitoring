import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Patient Service',
  description: 'Patient records with field-level encryption, and patient groups.',
  defaultPort: 3002,
});
