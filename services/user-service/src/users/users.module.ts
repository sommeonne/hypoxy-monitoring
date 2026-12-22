import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { PatientAccountsController } from '../internal/patient-accounts.controller';
import { SpecializationsModule } from '../specializations/specializations.module';

@Module({
  imports: [TypeOrmModule.forFeature([User]), SpecializationsModule],
  controllers: [UsersController, PatientAccountsController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
