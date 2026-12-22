import 'reflect-metadata';
import { ValidationPipe, type INestApplication, type Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';

export interface BootstrapOptions {
  module: Type<unknown>;
  title: string;
  description: string;
  defaultPort: number;
  /** Where Swagger UI is served. Defaults to `docs`; `false` turns it off. */
  docsPath?: string | false;
  /** Leave the body unparsed, for a service that streams requests on (the gateway). */
  rawBody?: boolean;
  /** Parse the body and also keep its bytes on `req.rawBody`, to check a webhook signature. */
  keepRawBody?: boolean;
  /** Runs before the routes are registered, for example to add Express middleware. */
  configure?: (app: INestApplication) => void;
}

/** Starts a service with the same logging, validation, docs and shutdown behaviour everywhere. */
export async function bootstrapService(options: BootstrapOptions): Promise<void> {
  // Nest types these options as a class, but it only reads plain properties from them.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const app = await NestFactory.create(options.module, {
    bufferLogs: true,
    bodyParser: !options.rawBody,
    rawBody: options.keepRawBody ?? false,
  });
  app.useLogger(app.get(Logger));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
  options.configure?.(app);

  if (options.docsPath !== false) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle(options.title)
        .setDescription(options.description)
        .setVersion('2.0')
        .build(),
    );
    SwaggerModule.setup(options.docsPath ?? 'docs', app, document);
  }

  const port = Number(process.env.PORT ?? options.defaultPort);
  await app.listen(port);
}
