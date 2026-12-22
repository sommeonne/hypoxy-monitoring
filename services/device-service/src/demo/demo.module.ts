import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemoSeeder } from './demo.seeder';
import { Measurement } from '../measurements/measurement.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Measurement])],
  providers: [DemoSeeder],
})
export class DemoModule {}
