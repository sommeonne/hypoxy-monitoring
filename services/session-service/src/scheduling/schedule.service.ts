import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, MoreThan, MoreThanOrEqual, Repository, type EntityManager } from 'typeorm';
import {
  BookingStatus,
  DEFAULT_BOOKING_SETTINGS,
  isDemoMode,
  type BookingSettingsDto,
  type BookingSettingsInput,
  type ScheduleDto,
  type WorkingHours,
} from '@hypoxy/contracts';
import { BlockedDay } from './blocked-day.entity';
import { BOOKING_SETTINGS_ID, BookingSettings } from './booking-settings.entity';
import { Booking } from './booking.entity';
import { addDays, localDate, zonedToUtc } from './clinic-time';
import { lockDoctorCalendar } from './doctor-lock';
import { WorkingHoursEntity } from './working-hours.entity';

const DEFAULT_TIME_ZONE = 'Europe/Kyiv';

function checkedTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    throw new Error(`CLINIC_TIME_ZONE is not a known time zone: ${timeZone}`);
  }
  return timeZone;
}

/** The clinic's booking settings, and the working hours and blocked days of each doctor. */
@Injectable()
export class ScheduleService {
  private readonly timeZone: string;
  private readonly demo: boolean;

  constructor(
    @InjectRepository(BookingSettings) private readonly settingsRepo: Repository<BookingSettings>,
    @InjectRepository(WorkingHoursEntity) private readonly hours: Repository<WorkingHoursEntity>,
    @InjectRepository(BlockedDay) private readonly days: Repository<BlockedDay>,
    config: ConfigService,
  ) {
    this.timeZone = checkedTimeZone(
      config.get<string>('CLINIC_TIME_ZONE', DEFAULT_TIME_ZONE) || DEFAULT_TIME_ZONE,
    );
    this.demo = isDemoMode({ DEMO_MODE: config.get<string>('DEMO_MODE') });
  }

  /**
   * Inside a transaction, pass its `manager`. A transaction that asks for a second connection
   * can wait forever when many of them take the whole pool.
   */
  async settings(manager: EntityManager = this.settingsRepo.manager): Promise<BookingSettingsDto> {
    const saved = await manager
      .getRepository(BookingSettings)
      .findOne({ where: { id: BOOKING_SETTINGS_ID } });
    const { slotMinutes, priceCents } = saved ?? DEFAULT_BOOKING_SETTINGS;
    return {
      slotMinutes,
      priceCents,
      timeZone: this.timeZone,
      // The controller fills it in: no call to another service in a transaction.
      onlinePayment: false,
      demo: this.demo,
    };
  }

  async updateSettings(input: BookingSettingsInput): Promise<BookingSettingsDto> {
    await this.settingsRepo.save({
      id: BOOKING_SETTINGS_ID,
      slotMinutes: input.slotMinutes,
      priceCents: input.priceCents,
    });
    return this.settings();
  }

  /** Blocked days in the past are left out. For `manager`, see `settings`. */
  async schedule(
    doctorId: string,
    manager: EntityManager = this.hours.manager,
  ): Promise<ScheduleDto> {
    const hours = await manager
      .getRepository(WorkingHoursEntity)
      .find({ where: { doctorId }, order: { weekday: 'ASC' } });
    const days = await manager.getRepository(BlockedDay).find({
      where: { doctorId, date: MoreThanOrEqual(localDate(new Date(), this.timeZone)) },
      order: { date: 'ASC' },
    });
    return {
      hours: hours.map(({ weekday, from, to }) => ({ weekday, from, to })),
      blockedDays: days.map((day) => day.date),
    };
  }

  /** Bookings that already exist stay, also outside the new hours. */
  async replaceHours(doctorId: string, hours: readonly WorkingHours[]): Promise<ScheduleDto> {
    await this.hours.manager.transaction(async (manager) => {
      await lockDoctorCalendar(manager, doctorId);
      const repo = manager.getRepository(WorkingHoursEntity);
      await repo.delete({ doctorId });
      if (hours.length > 0) {
        await repo.insert(hours.map(({ weekday, from, to }) => ({ doctorId, weekday, from, to })));
      }
    });
    return this.schedule(doctorId);
  }

  async blockDay(doctorId: string, date: string): Promise<ScheduleDto> {
    const from = zonedToUtc(date, '00:00', this.timeZone);
    const nextDay = zonedToUtc(addDays(date, 1), '00:00', this.timeZone);
    await this.days.manager.transaction(async (manager) => {
      await lockDoctorCalendar(manager, doctorId);
      const booked = await manager.getRepository(Booking).exists({
        where: {
          doctorId,
          status: In([BookingStatus.Held, BookingStatus.Confirmed]),
          startsAt: Between(from, new Date(nextDay.getTime() - 1)),
          // A missed booking has ended and cannot be cancelled, so it must not count.
          endsAt: MoreThan(new Date()),
        },
      });
      if (booked) {
        throw new ConflictException('This day has bookings. Cancel them before you block it.');
      }
      await manager.getRepository(BlockedDay).upsert({ doctorId, date }, ['doctorId', 'date']);
    });
    return this.schedule(doctorId);
  }

  async unblockDay(doctorId: string, date: string): Promise<ScheduleDto> {
    await this.days.delete({ doctorId, date });
    return this.schedule(doctorId);
  }
}
