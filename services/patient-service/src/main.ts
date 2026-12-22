import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';
import { encryptionKey } from './crypto/field-encryption';

// Fail at start-up with a clear message, not on the first patient write.
encryptionKey();

void bootstrapService({
  module: AppModule,
  title: 'Patient Service',
  description: 'Patient records with field-level encryption, and patient groups.',
  defaultPort: 3002,
});
