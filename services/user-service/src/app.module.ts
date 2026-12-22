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
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { SpecializationsModule } from './specializations/specializations.module';
import { DemoModule } from './demo/demo.module';
import { User } from './users/user.entity';
import { Specialization } from './specializations/specialization.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    createLoggerModule(),
    TypeOrmModule.forRootAsync(typeOrmRootOptions([User, Specialization])),
    ServiceClientModule,
    HealthModule,
    UsersModule,
    SpecializationsModule,
    AuthModule,
    DemoModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: RolesGuard }],
})
export class AppModule {}
