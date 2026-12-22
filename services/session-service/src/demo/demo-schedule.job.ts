import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEMO_PATIENTS, DEMO_USERS, WEEKDAYS, isDemoMode } from '@hypoxy/contracts';
import { BookingsService } from '../scheduling/bookings.service';
import { ScheduleService } from '../scheduling/schedule.service';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Visitors of a demo server share one doctor and one patient, and can use up or cancel what
 * the demo needs. Every hour this job gives the doctor working hours and the patient a
 * booking again, but only when there are none.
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
    const { hours } = await this.schedule.schedule(doctorId);
    if (hours.length > 0) return;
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
    const slot = (await this.bookings.slotsOf(doctorId))
      .flatMap((day) => day.slots)
      .find((candidate) => candidate.available);
    if (slot) await this.bookings.book({ patientId, doctorId }, slot.startsAt);
  }
}
