import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'Device Service',
  description: 'Receives device readings and stores them in the doctor’s live session.',
  defaultPort: 3001,
});
