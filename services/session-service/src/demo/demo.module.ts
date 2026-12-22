import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemoScheduleJob } from './demo-schedule.job';
import { SchedulingModule } from '../scheduling/scheduling.module';
import { DemoSeeder } from './demo.seeder';
import { Session } from '../sessions/session.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Session]), SchedulingModule],
  providers: [DemoSeeder, DemoScheduleJob],
})
export class DemoModule {}
