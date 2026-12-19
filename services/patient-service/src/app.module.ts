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
import { PatientsModule } from './patients/patients.module';
import { GroupsModule } from './groups/groups.module';
import { DemoModule } from './demo/demo.module';
import { Patient } from './patients/patient.entity';
import { Group } from './groups/group.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    createLoggerModule(),
    TypeOrmModule.forRootAsync(typeOrmRootOptions([Patient, Group])),
    ServiceClientModule,
    HealthModule,
    GroupsModule,
    PatientsModule,
    DemoModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: RolesGuard }],
})
export class AppModule {}
