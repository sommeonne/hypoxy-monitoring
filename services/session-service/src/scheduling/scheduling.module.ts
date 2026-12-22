import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlockedDay } from './blocked-day.entity';
import { BookingSettings } from './booking-settings.entity';
import { BookingPaymentsJob } from './booking-payments.job';
import { BookingPaymentsService } from './booking-payments.service';
import { Booking } from './booking.entity';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { PaymentsClient } from './payments.client';
import { ScheduleController } from './schedule.controller';
import { ScheduleService } from './schedule.service';
import { WorkingHoursEntity } from './working-hours.entity';

export const SCHEDULING_ENTITIES = [Booking, BookingSettings, WorkingHoursEntity, BlockedDay];

/** Working hours, slots and bookings. */
@Module({
  imports: [TypeOrmModule.forFeature(SCHEDULING_ENTITIES)],
  controllers: [BookingsController, ScheduleController],
  providers: [
    BookingsService,
    ScheduleService,
    PaymentsClient,
    BookingPaymentsService,
    BookingPaymentsJob,
  ],
  exports: [BookingsService, ScheduleService, BookingPaymentsService],
})
export class SchedulingModule {}
