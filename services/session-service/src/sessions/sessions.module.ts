import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Session } from './session.entity';
import { SessionsService } from './sessions.service';
import { SessionsController } from './sessions.controller';
import { SchedulingModule } from '../scheduling/scheduling.module';
import { InternalController } from '../internal/internal.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Session]), SchedulingModule],
  controllers: [SessionsController, InternalController],
  providers: [SessionsService],
})
export class SessionsModule {}
