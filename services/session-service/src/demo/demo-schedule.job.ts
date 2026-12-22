import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEMO_PATIENTS, DEMO_USERS, WEEKDAYS, isDemoMode, type SlotDto } from '@hypoxy/contracts';
import { BookingsService } from '../scheduling/bookings.service';
import { ScheduleService } from '../scheduling/schedule.service';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Visitors of a demo server share one doctor and one patient, and can use up or cancel what
 * the demo needs. Every hour this job repairs it: when the doctor has no free time left, it
 * restores the working hours and removes the blocked days. When the patient has no upcoming
 * booking, it adds one.
 */
@Injectable()
export class DemoScheduleJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(DemoScheduleJob.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly config: ConfigService,
    private readonly schedule: ScheduleService,
    private readonly bookings: BookingsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') })) return;
    this.timer = setInterval(() => void this.run(), HOUR_MS);
    await this.run();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  private async run(): Promise<void> {
    try {
      await this.restoreHours();
      await this.restoreBooking();
    } catch (error) {
      this.logger.warn({ err: error }, 'Could not restore the demo schedule');
    }
  }

  private async restoreHours(): Promise<void> {
    const doctorId = DEMO_USERS.doctor.id;
    if (await this.nextFreeSlot()) return;
    const { blockedDays } = await this.schedule.schedule(doctorId);
    for (const day of blockedDays) await this.schedule.unblockDay(doctorId, day);
    await this.schedule.replaceHours(
      doctorId,
      WEEKDAYS.map((weekday) => ({ weekday, from: '08:00', to: '20:00' })),
    );
  }

  private async restoreBooking(): Promise<void> {
    const patientId = DEMO_PATIENTS[0]?.id;
    if (!patientId) return;
    const { count } = await this.bookings.countUpcomingForPatient(patientId);
    if (count > 0) return;
    const doctorId = DEMO_USERS.doctor.id;
    const slot = await this.nextFreeSlot();
    if (slot) await this.bookings.book({ patientId, doctorId }, slot.startsAt);
  }

  private async nextFreeSlot(): Promise<SlotDto | undefined> {
    const days = await this.bookings.slotsOf(DEMO_USERS.doctor.id);
    return days.flatMap((day) => day.slots).find((slot) => slot.available);
  }
}
