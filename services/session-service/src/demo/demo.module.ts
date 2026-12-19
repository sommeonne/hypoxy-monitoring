import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemoSeeder } from './demo.seeder';
import { Session } from '../sessions/session.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Session])],
  providers: [DemoSeeder],
})
export class DemoModule {}
