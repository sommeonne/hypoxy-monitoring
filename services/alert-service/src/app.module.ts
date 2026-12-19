import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  createLoggerModule,
  HealthModule,
  RedisModule,
  RolesGuard,
  ServiceClientModule,
  typeOrmRootOptions,
} from '@hypoxy/nest-common';
import { AlertsModule } from './alerts/alerts.module';
import { Alert } from './alerts/alert.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    createLoggerModule(),
    TypeOrmModule.forRootAsync(typeOrmRootOptions([Alert])),
    RedisModule,
    ServiceClientModule,
    HealthModule,
    AlertsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: RolesGuard }],
})
export class AppModule {}
