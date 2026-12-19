import { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import type { DataSourceOptions } from 'typeorm';

type Entities = NonNullable<DataSourceOptions['entities']>;

/**
 * Postgres connection for one service database. `synchronize` keeps the schema in step
 * with the entities, which suits this demo project. A production setup would use migrations.
 */
export function typeOrmRootOptions(entities: Entities): TypeOrmModuleAsyncOptions {
  return {
    inject: [ConfigService],
    useFactory: (config: ConfigService) => ({
      type: 'postgres' as const,
      host: config.get<string>('DB_HOST', 'localhost'),
      port: Number(config.get<string>('DB_PORT', '5432')),
      username: config.get<string>('DB_USER', 'hypoxy'),
      password: config.get<string>('DB_PASSWORD', 'hypoxy_password'),
      database: config.getOrThrow<string>('DB_NAME'),
      entities,
      synchronize: config.get<string>('DB_SYNCHRONIZE', 'true') === 'true',
      logging: config.get<string>('DB_LOGGING', 'false') === 'true',
    }),
  };
}
