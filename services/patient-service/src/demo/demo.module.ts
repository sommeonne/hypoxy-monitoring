import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemoSeeder } from './demo.seeder';
import { Patient } from '../patients/patient.entity';
import { Group } from '../groups/group.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Patient, Group])],
  providers: [DemoSeeder],
})
export class DemoModule {}
