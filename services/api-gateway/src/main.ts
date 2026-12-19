import { bootstrapService } from '@hypoxy/nest-common';
import { AppModule } from './app.module';
import { ProxyService } from './proxy/proxy.service';

void bootstrapService({
  module: AppModule,
  title: 'API Gateway',
  description: 'Checks the JWT, proxies /api to the services and relays live events.',
  defaultPort: 3000,
  // The proxy streams request bodies on without parsing them.
  rawBody: true,
  docsPath: false,
  configure: (app) => {
    app.enableCors({
      origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
      credentials: true,
    });
    const proxy = app.get(ProxyService);
    app.use(proxy.handle);
  },
});
