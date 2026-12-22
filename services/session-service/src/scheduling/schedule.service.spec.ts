import { ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import type { BlockedDay } from './blocked-day.entity';
import type { BookingSettings } from './booking-settings.entity';
import { ScheduleService } from './schedule.service';
import type { WorkingHoursEntity } from './working-hours.entity';

interface MockRepo {
  find: jest.Mock;
  findOne: jest.Mock;
  exists: jest.Mock;
  save: jest.Mock;
  insert: jest.Mock;
  upsert: jest.Mock;
  delete: jest.Mock;
  manager: { transaction: jest.Mock; getRepository: jest.Mock };
}

function mockRepo(): MockRepo {
  return {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    exists: jest.fn().mockResolvedValue(false),
    save: jest.fn((value: unknown) => Promise.resolve(value)),
    insert: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
    manager: { transaction: jest.fn(), getRepository: jest.fn() },
  };
}

function build(env: Record<string, string> = {}) {
  const settings = mockRepo();
  const hours = mockRepo();
  const days = mockRepo();
  const bookings = mockRepo();
  const byName: Record<string, MockRepo> = {
    WorkingHoursEntity: hours,
    BlockedDay: days,
    Booking: bookings,
    BookingSettings: settings,
  };
  const manager = {
    query: jest.fn(),
    getRepository: (entity: { name: string }) => byName[entity.name],
  };
  for (const repo of [settings, hours, days]) {
    repo.manager.getRepository.mockImplementation(manager.getRepository);
    repo.manager.transaction.mockImplementation((run: (m: typeof manager) => unknown) =>
      run(manager),
    );
  }
  const config = { get: (key: string, fallback?: string) => env[key] ?? fallback };
  const service = new ScheduleService(
    settings as unknown as Repository<BookingSettings>,
    hours as unknown as Repository<WorkingHoursEntity>,
    days as unknown as Repository<BlockedDay>,
    config as unknown as ConfigService,
  );
  return { service, settings, hours, days, bookings, manager };
}

describe('ScheduleService', () => {
  it('starts with 60 minutes and 40 euros in the clinic time zone', async () => {
    const { service } = build();
    expect(await service.settings()).toEqual({
      slotMinutes: 60,
      priceCents: 4000,
      timeZone: 'Europe/Kyiv',
      onlinePayment: false,
      demo: false,
    });
  });

  it('refuses to start with an unknown time zone', () => {
    expect(() => build({ CLINIC_TIME_ZONE: 'Europe/Nowhere' })).toThrow('CLINIC_TIME_ZONE');
  });

  it('refuses to block a day that has open bookings, in clinic time', async () => {
    const { service, bookings, days } = build();
    bookings.exists.mockResolvedValue(true);
    await expect(service.blockDay('doctor-1', '2026-12-29')).rejects.toThrow(ConflictException);
    expect(days.upsert).not.toHaveBeenCalled();
    const [{ where }] = bookings.exists.mock.calls[0] as [
      { where: { startsAt: { value: Date[] }; status: { value: string[] } } },
    ];
    expect(where.startsAt.value.map((date) => date.toISOString())).toEqual([
      '2026-12-28T22:00:00.000Z',
      '2026-12-29T21:59:59.999Z',
    ]);
    expect(where.status.value).toEqual(['held', 'confirmed']);
  });

  it('does not count a booking that has ended, because nobody can cancel it any more', async () => {
    const { service, bookings } = build();
    const before = Date.now();
    await service.blockDay('doctor-1', '2026-12-29');
    const [{ where }] = bookings.exists.mock.calls[0] as [
      { where: { endsAt?: { type: string; value: Date } } },
    ];
    expect(where.endsAt?.type).toBe('moreThan');
    expect(where.endsAt?.value.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('blocks a free day; blocking it again is not an error', async () => {
    const { service, days, manager } = build();
    await service.blockDay('doctor-1', '2026-12-29');
    await service.blockDay('doctor-1', '2026-12-29');
    expect(days.upsert).toHaveBeenCalledWith({ doctorId: 'doctor-1', date: '2026-12-29' }, [
      'doctorId',
      'date',
    ]);
    expect(manager.query).toHaveBeenCalledWith(expect.stringContaining('pg_advisory_xact_lock'), [
      'doctor-1',
    ]);
  });

  it('replaces the hours of this doctor only', async () => {
    const { service, hours } = build();
    const monday = { weekday: 1 as const, from: '09:00', to: '17:00' };
    await service.replaceHours('doctor-1', [monday]);
    expect(hours.delete).toHaveBeenCalledWith({ doctorId: 'doctor-1' });
    expect(hours.insert).toHaveBeenCalledWith([{ ...monday, doctorId: 'doctor-1' }]);
  });
});
