import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';

void bootstrapService({
  module: AppModule,
  title: 'User Service',
  description: 'Accounts, Google and demo sign-in, specializations.',
  defaultPort: 3007,
});
