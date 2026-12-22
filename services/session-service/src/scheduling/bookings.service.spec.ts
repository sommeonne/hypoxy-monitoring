import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import { BookingStatus, Role, type BookingSettingsDto } from '@hypoxy/contracts';
import type { AuthUser, ServiceClient } from '@hypoxy/nest-common';
import type { ConfigService } from '@nestjs/config';
import { Booking } from './booking.entity';
import { BookingsService } from './bookings.service';
import type { ScheduleService } from './schedule.service';

const patient: AuthUser = { id: 'user-3', role: Role.Patient, patientId: 'patient-1' };
const doctor: AuthUser = { id: 'doctor-1', role: Role.Doctor, patientId: null };
const admin: AuthUser = { id: 'admin-1', role: Role.Admin, patientId: null };

const NOW = new Date('2026-12-28T06:00:00Z');
const SLOT = '2026-12-29T07:00:00.000Z';
/** What the patient saw when they pressed the button. */
const OFFER = { startsAt: SLOT, endsAt: '2026-12-29T08:00:00.000Z', priceCents: 4500 };
const settings: BookingSettingsDto = {
  slotMinutes: 60,
  priceCents: 4500,
  timeZone: 'Europe/Kyiv',
  onlinePayment: false,
  demo: false,
};

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return Object.assign(new Booking(), {
    id: 'booking-1',
    patientId: 'patient-1',
    doctorId: 'doctor-1',
    startsAt: new Date(SLOT),
    endsAt: new Date('2026-12-29T08:00:00Z'),
    priceCents: 4000,
    status: BookingStatus.Confirmed,
    cancelledBy: null,
    sessionId: null,
    createdAt: NOW,
    ...overrides,
  });
}

describe('BookingsService', () => {
  const repo = {
    find: jest.fn(),
    findOne: jest.fn(),
    count: jest.fn(),
    exists: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    create: jest.fn((data: Partial<Booking>) => Object.assign(new Booking(), data)),
    manager: { transaction: jest.fn(), getRepository: jest.fn() },
  };
  const sessions = { exists: jest.fn() };
  const manager = {
    query: jest.fn(),
    getRepository: (entity: { name: string }) => (entity.name === 'Session' ? sessions : repo),
  };
  const client = { get: jest.fn() };
  const schedule = { settings: jest.fn(), schedule: jest.fn() };
  let service: BookingsService;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    jest.clearAllMocks();
    repo.find.mockResolvedValue([]);
    repo.exists.mockResolvedValue(false);
    sessions.exists.mockResolvedValue(false);
    repo.save.mockImplementation((entity: Booking) =>
      Promise.resolve(Object.assign(makeBooking(), entity)),
    );
    repo.manager.transaction.mockImplementation((run: (m: typeof manager) => unknown) =>
      run(manager),
    );
    client.get.mockResolvedValue({ id: 'patient-1', doctorId: 'doctor-1' });
    schedule.settings.mockResolvedValue(settings);
    schedule.schedule.mockResolvedValue({
      hours: ([1, 2, 3, 4, 5] as const).map((weekday) => ({ weekday, from: '09:00', to: '12:00' })),
      blockedDays: [],
    });
    service = new BookingsService(
      repo as unknown as Repository<Booking>,
      client as unknown as ServiceClient,
      schedule as unknown as ScheduleService,
      { get: jest.fn() } as unknown as ConfigService,
    );
  });

  afterEach(() => jest.useRealTimers());

  describe('create', () => {
    it('books with the assigned doctor and copies the price and the end', async () => {
      await service.create(patient, OFFER);
      // With the patient's own identity: the internal route also returns deleted patients.
      expect(client.get).toHaveBeenCalledWith(expect.any(String), '/patients/patient-1', patient);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: 'patient-1',
          doctorId: 'doctor-1',
          startsAt: new Date(SLOT),
          endsAt: new Date('2026-12-29T08:00:00Z'),
          priceCents: 4500,
          status: BookingStatus.Confirmed,
        }),
      );
      expect(manager.query).toHaveBeenCalledWith(expect.stringContaining('advisory'), ['doctor-1']);
      // On the connection of the transaction, or many bookings at once lock up the pool.
      expect(schedule.settings.mock.calls).toEqual([[manager], [manager]]);
      expect(schedule.schedule.mock.calls).toEqual([['doctor-1', manager]]);
    });

    it.each([
      ['between two slots', '2026-12-29T07:30:00.000Z'],
      ['outside the working hours', '2026-12-29T15:00:00.000Z'],
      ['less than an hour ahead', '2026-12-28T07:00:00.000Z', '2026-12-28T06:30:00Z'],
      ['more than 14 days ahead', '2027-01-12T07:00:00.000Z'],
    ])('refuses a start %s', async (_name, startsAt, now = NOW.toISOString()) => {
      jest.setSystemTime(new Date(now));
      await expect(service.create(patient, { ...OFFER, startsAt })).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('refuses a second booking while the patient has an open one with this doctor', async () => {
      repo.exists.mockResolvedValue(true);
      const booking = service.create(patient, OFFER);
      await expect(booking).rejects.toThrow(ConflictException);
      await expect(booking).rejects.toThrow('You already have a booking');
      expect(repo.save).not.toHaveBeenCalled();
      const [{ where }] = repo.exists.mock.calls[0] as [
        {
          where: {
            patientId: string;
            doctorId: string;
            status: { value: string[] };
            endsAt: { type: string; value: Date };
          };
        },
      ];
      expect(where).toMatchObject({ patientId: 'patient-1', doctorId: 'doctor-1' });
      expect(where.status.value).toEqual(['held', 'confirmed']);
      // A missed booking has ended: it does not keep the patient from booking again.
      expect(where.endsAt).toMatchObject({ type: 'moreThan', value: NOW });
    });

    it('refuses a booking while the session of the last one is live', async () => {
      sessions.exists.mockResolvedValue(true);
      await expect(service.create(patient, OFFER)).rejects.toThrow('Your session is still running');
      expect(sessions.exists).toHaveBeenCalledWith({
        where: { patientId: 'patient-1', doctorId: 'doctor-1', status: 'active' },
      });
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('refuses a taken slot', async () => {
      repo.find.mockResolvedValue([makeBooking({ patientId: 'patient-2' })]);
      await expect(service.create(patient, OFFER)).rejects.toThrow(
        'This time is already taken. Choose another one.',
      );
    });

    it.each([
      ['price', { priceCents: 4000 }],
      ['length', { endsAt: '2026-12-29T07:45:00.000Z' }],
    ])('refuses when the %s is not what the patient saw', async (_name, seen) => {
      const booking = service.create(patient, { ...OFFER, ...seen });
      await expect(booking).rejects.toThrow(ConflictException);
      await expect(booking).rejects.toThrow('The price or the length has changed');
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('turns the overlap constraint of the database into 409', async () => {
      repo.save.mockRejectedValue(
        new QueryFailedError('INSERT', [], Object.assign(new Error('x'), { code: '23P01' })),
      );
      await expect(service.create(patient, OFFER)).rejects.toThrow(ConflictException);
    });
  });

  describe('list', () => {
    it.each([
      ['a patient', patient, { patientId: 'patient-1' }],
      ['a doctor', doctor, { doctorId: 'doctor-1' }],
      ['an administrator', admin, {}],
    ])('scopes the bookings of %s', async (_name, user, where) => {
      await service.list(user);
      expect(repo.find).toHaveBeenCalledWith({ where, order: { startsAt: 'DESC' } });
    });
  });

  describe('cancel', () => {
    it('stores who cancelled', async () => {
      repo.findOne.mockResolvedValue(makeBooking());
      const cancelled = await service.cancel('booking-1', doctor);
      expect(cancelled).toMatchObject({ status: 'cancelled', cancelledBy: 'doctor' });
    });

    it.each([
      ['another patient', { ...patient, patientId: 'patient-2' }],
      ['another doctor', { ...doctor, id: 'doctor-2' }],
    ])('answers 404 to %s', async (_name, user) => {
      repo.findOne.mockResolvedValue(makeBooking());
      await expect(service.cancel('booking-1', user)).rejects.toThrow(NotFoundException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it.each([
      ['patient', patient, SLOT, false],
      ['patient', patient, '2026-12-29T06:59:59Z', true],
      ['doctor', doctor, '2026-12-29T07:59:59Z', true],
      ['doctor', doctor, '2026-12-29T08:00:00Z', false],
      ['admin', admin, '2026-12-29T07:59:59Z', true],
      ['admin', admin, '2026-12-29T08:00:00Z', false],
    ])('lets the %s cancel (%#) only in time', async (_name, user, now, allowed) => {
      jest.setSystemTime(new Date(now));
      repo.findOne.mockResolvedValue(makeBooking());
      const cancelling = service.cancel('booking-1', user);
      if (allowed) await expect(cancelling).resolves.toMatchObject({ status: 'cancelled' });
      else await expect(cancelling).rejects.toThrow(ConflictException);
    });

    it.each([BookingStatus.Used, BookingStatus.Cancelled, BookingStatus.Expired])(
      'refuses a %s booking',
      async (status) => {
        repo.findOne.mockResolvedValue(makeBooking({ status }));
        await expect(service.cancel('booking-1', admin)).rejects.toThrow(ConflictException);
      },
    );
  });

  it('counts open bookings that have not ended', async () => {
    repo.count.mockResolvedValue(2);
    expect(await service.countUpcomingForPatient('patient-1')).toEqual({ count: 2 });
    const [{ where }] = repo.count.mock.calls[0] as [
      { where: { status: { value: string[] }; endsAt: { type: string; value: Date } } },
    ];
    expect(where.status.value).toEqual(['held', 'confirmed']);
    expect(where.endsAt).toMatchObject({ type: 'moreThan', value: NOW });
  });
});
