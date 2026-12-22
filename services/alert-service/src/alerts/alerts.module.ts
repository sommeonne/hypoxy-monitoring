import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Alert } from './alert.entity';
import { AlertsService } from './alerts.service';
import { AlertsController } from './alerts.controller';
import { AlertStreamConsumer } from './alert-stream.consumer';
import { InternalController } from '../internal/internal.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Alert])],
  controllers: [AlertsController, InternalController],
  providers: [AlertsService, AlertStreamConsumer],
})
export class AlertsModule {}
