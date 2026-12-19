import { Module } from '@nestjs/common';
import { AnalysisService } from './analysis.service';
import { AnalysisController } from './analysis.controller';
import { MeasurementSubscriber } from './measurement-subscriber';
import { InternalController } from '../internal/internal.controller';

@Module({
  controllers: [AnalysisController, InternalController],
  providers: [AnalysisService, MeasurementSubscriber],
})
export class AnalysisModule {}
