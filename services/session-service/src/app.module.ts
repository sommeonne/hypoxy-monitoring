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
import { SessionsModule } from './sessions/sessions.module';
import { DemoModule } from './demo/demo.module';
import { Session } from './sessions/session.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    createLoggerModule(),
    TypeOrmModule.forRootAsync(typeOrmRootOptions([Session])),
    RedisModule,
    ServiceClientModule,
    HealthModule,
    SessionsModule,
    DemoModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: RolesGuard }],
})
export class AppModule {}
