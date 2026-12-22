import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  createLoggerModule,
  HealthModule,
  RolesGuard,
  ServiceClientModule,
  typeOrmRootOptions,
} from '@hypoxy/nest-common';
import { PAYMENT_ENTITIES, PaymentsModule } from './payments/payments.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    createLoggerModule(),
    TypeOrmModule.forRootAsync(typeOrmRootOptions(PAYMENT_ENTITIES)),
    ServiceClientModule,
    HealthModule,
    PaymentsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: RolesGuard }],
})
export class AppModule {}
