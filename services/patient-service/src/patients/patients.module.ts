import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Patient } from './patient.entity';
import { PatientsService } from './patients.service';
import { PatientsController } from './patients.controller';
import { InternalController } from '../internal/internal.controller';
import { GroupsModule } from '../groups/groups.module';

@Module({
  imports: [TypeOrmModule.forFeature([Patient]), GroupsModule],
  controllers: [PatientsController, InternalController],
  providers: [PatientsService],
})
export class PatientsModule {}
