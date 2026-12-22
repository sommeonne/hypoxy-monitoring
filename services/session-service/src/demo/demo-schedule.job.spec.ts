import type { ConfigService } from '@nestjs/config';
import { DEMO_PATIENTS, DEMO_USERS, type ScheduleDto } from '@hypoxy/contracts';
import type { BookingsService } from '../scheduling/bookings.service';
import type { ScheduleService } from '../scheduling/schedule.service';
import { DemoScheduleJob } from './demo-schedule.job';

const HOUR = 60 * 60 * 1000;
const doctorId = DEMO_USERS.doctor.id;
const patientId = DEMO_PATIENTS[0]?.id;
const slot = (startsAt: string, available: boolean) => ({
  startsAt,
  endsAt: startsAt,
  available,
  taken: !available,
});

describe('DemoScheduleJob', () => {
  const schedule = { schedule: jest.fn(), replaceHours: jest.fn(), unblockDay: jest.fn() };
  const bookings = { countUpcomingForPatient: jest.fn(), slotsOf: jest.fn(), book: jest.fn() };
  let job: DemoScheduleJob;

  function build(demo: boolean): DemoScheduleJob {
    return new DemoScheduleJob(
      { get: () => (demo ? 'true' : undefined) } as unknown as ConfigService,
      schedule as unknown as ScheduleService,
      bookings as unknown as BookingsService,
    );
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.resetAllMocks();
    schedule.schedule.mockResolvedValue({ hours: [], blockedDays: [] } satisfies ScheduleDto);
    bookings.countUpcomingForPatient.mockResolvedValue({ count: 0 });
    bookings.slotsOf.mockResolvedValue([
      { date: 'today', slots: [slot('taken', false)] },
      { date: 'tomorrow', slots: [slot('free-1', true), slot('free-2', true)] },
    ]);
    job = build(true);
  });

  afterEach(() => {
    job.onApplicationShutdown();
    jest.useRealTimers();
  });

  it('adds daily hours and one booking in the next free slot', async () => {
    bookings.slotsOf.mockResolvedValueOnce([]);
    await job.onApplicationBootstrap();
    const [id, hours] = schedule.replaceHours.mock.calls[0] as [string, ScheduleDto['hours']];
    expect(id).toBe(doctorId);
    expect(hours).toHaveLength(7);
    expect(hours[0]).toEqual({ weekday: 1, from: '08:00', to: '20:00' });
    expect(bookings.book).toHaveBeenCalledTimes(1);
    expect(bookings.book).toHaveBeenCalledWith({ patientId, doctorId }, 'free-1');
  });

  it('removes blocked days and short hours that leave no free time', async () => {
    schedule.schedule.mockResolvedValue({
      hours: [{ weekday: 1, from: '10:00', to: '10:01' }],
      blockedDays: ['2026-12-29', '2026-12-30'],
    });
    bookings.slotsOf.mockResolvedValueOnce([{ date: 'today', slots: [slot('taken', false)] }]);
    await job.onApplicationBootstrap();
    expect(schedule.unblockDay.mock.calls).toEqual([
      [doctorId, '2026-12-29'],
      [doctorId, '2026-12-30'],
    ]);
    expect(schedule.replaceHours).toHaveBeenCalledTimes(1);
    expect(bookings.book).toHaveBeenCalledWith({ patientId, doctorId }, 'free-1');
  });

  it('leaves existing hours and bookings alone', async () => {
    schedule.schedule.mockResolvedValue({
      hours: [{ weekday: 1, from: '10:00', to: '12:00' }],
      blockedDays: ['2026-12-29'],
    });
    bookings.countUpcomingForPatient.mockResolvedValue({ count: 1 });
    await job.onApplicationBootstrap();
    expect(schedule.replaceHours).not.toHaveBeenCalled();
    expect(schedule.unblockDay).not.toHaveBeenCalled();
    expect(bookings.book).not.toHaveBeenCalled();
  });

  it('runs every hour, and a failure does not stop the next run', async () => {
    bookings.book.mockRejectedValueOnce(new Error('taken'));
    await job.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(2 * HOUR);
    expect(bookings.book).toHaveBeenCalledTimes(3);
  });

  it('does nothing outside demo mode', async () => {
    job = build(false);
    await job.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(2 * HOUR);
    expect(bookings.slotsOf).not.toHaveBeenCalled();
    expect(schedule.schedule).not.toHaveBeenCalled();
  });
});
