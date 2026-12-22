import { LoggerModule } from 'nestjs-pino';
import type { DynamicModule } from '@nestjs/common';

/**
 * JSON logs by default (containers, log collectors). Pretty single-line logs when a developer
 * runs a service in a terminal, or when LOG_PRETTY=true.
 */
export function createLoggerModule(): DynamicModule {
  const pretty = process.env.LOG_PRETTY
    ? process.env.LOG_PRETTY === 'true'
    : process.stdout.isTTY && process.env.NODE_ENV !== 'production';
  return LoggerModule.forRoot({
    pinoHttp: {
      level: process.env.LOG_LEVEL ?? 'info',
      autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
      redact: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.headers["x-internal-token"]',
      ],
      ...(pretty ? { transport: { target: 'pino-pretty', options: { singleLine: true } } } : {}),
    },
  });
}
