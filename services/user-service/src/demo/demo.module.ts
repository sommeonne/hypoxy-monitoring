import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DemoSeeder } from './demo.seeder';
import { User } from '../users/user.entity';
import { Specialization } from '../specializations/specialization.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Specialization])],
  providers: [DemoSeeder],
})
export class DemoModule {}
