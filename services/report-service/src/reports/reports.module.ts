import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportLog } from './report-log.entity';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { ReportMailer } from './report-mailer';

@Module({
  imports: [TypeOrmModule.forFeature([ReportLog])],
  controllers: [ReportsController],
  providers: [ReportsService, ReportMailer],
})
export class ReportsModule {}
