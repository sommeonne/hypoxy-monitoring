import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlockedDay } from './blocked-day.entity';
import { BookingSettings } from './booking-settings.entity';
import { Booking } from './booking.entity';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { ScheduleController } from './schedule.controller';
import { ScheduleService } from './schedule.service';
import { WorkingHoursEntity } from './working-hours.entity';

export const SCHEDULING_ENTITIES = [Booking, BookingSettings, WorkingHoursEntity, BlockedDay];

/** Working hours, slots and bookings. */
@Module({
  imports: [TypeOrmModule.forFeature(SCHEDULING_ENTITIES)],
  controllers: [BookingsController, ScheduleController],
  providers: [BookingsService, ScheduleService],
  exports: [BookingsService, ScheduleService],
})
export class SchedulingModule {}
