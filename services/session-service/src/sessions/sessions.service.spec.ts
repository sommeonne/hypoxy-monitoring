import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { QueryFailedError, type Repository } from 'typeorm';
import {
  BookingStatus,
  REDIS_CHANNELS,
  Role,
  SessionStatus,
  type SessionStatsDto,
} from '@hypoxy/contracts';
import {
  SERVICE_IDENTITY,
  type AuthUser,
  type RedisService,
  type ServiceClient,
} from '@hypoxy/nest-common';
import { SessionsService } from './sessions.service';
import { Session } from './session.entity';
import { Booking } from '../scheduling/booking.entity';

const doctor: AuthUser = { id: 'doctor-1', role: Role.Doctor, patientId: null };
const patientUser: AuthUser = { id: 'user-3', role: Role.Patient, patientId: 'patient-1' };

const stats: SessionStatsDto = {
  totalMeasurements: 3,
  spo2: { avg: 90, min: 85, max: 97 },
  heartRate: { avg: 80, min: 70, max: 90 },
  respiratoryRate: { avg: 15, min: 14, max: 16 },
  tidalVolume: { avg: null, min: null, max: null },
  first: { spo2: 97, heartRate: 70, respiratoryRate: 14, tidalVolume: null },
  last: { spo2: 85, heartRate: 90, respiratoryRate: 16, tidalVolume: null },
};

function makeSession(overrides: Partial<Session> = {}): Session {
  return Object.assign(new Session(), {
    id: 'session-1',
    patientId: 'patient-1',
    doctorId: doctor.id,
    status: SessionStatus.Active,
    startedAt: new Date(Date.now() - 60_000),
    endedAt: null,
    o2Percentage: 12,
    plannedDurationSeconds: null,
    summary: null,
    conclusion: null,
    notes: null,
    createdAt: new Date(),
    ...overrides,
  });
}

type Repo = jest.Mocked<
  Pick<Repository<Session>, 'find' | 'findOne' | 'exists' | 'save' | 'create' | 'count'>
>;

const MINUTE = 60_000;

/** A confirmed booking whose slot starts in `startsIn` minutes. */
function makeBooking(startsIn = 10, overrides: Partial<Booking> = {}): Booking {
  const startsAt = new Date(Date.now() + startsIn * MINUTE);
  return Object.assign(new Booking(), {
    id: 'booking-1',
    patientId: 'patient-1',
    doctorId: doctor.id,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 60 * MINUTE),
    status: BookingStatus.Confirmed,
    sessionId: null,
    ...overrides,
  });
}

describe('SessionsService', () => {
  let repo: Repo;
  let redis: jest.Mocked<Pick<RedisService, 'publish' | 'setJson' | 'getJson' | 'delete'>>;
  let client: jest.Mocked<Pick<ServiceClient, 'get' | 'post'>>;
  let service: SessionsService;
  const bookings = { findOne: jest.fn(), save: jest.fn() };
  const env: Record<string, string> = {};

  beforeEach(() => {
    delete env.DEMO_MODE;
    bookings.findOne.mockReset().mockImplementation(() => Promise.resolve(makeBooking()));
    bookings.save.mockReset();
    const manager = {
      getRepository: (entity: unknown) => (entity === Booking ? bookings : repo),
      transaction: (run: (m: unknown) => unknown) => run(manager),
    };
    repo = {
      manager,
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      exists: jest.fn().mockResolvedValue(false),
      save: jest.fn((entity: Session) =>
        Promise.resolve(
          Object.assign(new Session(), { id: 'session-1', createdAt: new Date() }, entity),
        ),
      ),
      create: jest.fn((data: Partial<Session>) => Object.assign(new Session(), data)),
      count: jest.fn(),
    } as unknown as Repo;
    redis = { publish: jest.fn(), setJson: jest.fn(), getJson: jest.fn(), delete: jest.fn() };
    client = { get: jest.fn(), post: jest.fn() };
    const config = { get: (key: string) => env[key] } as unknown as ConfigService;
    service = new SessionsService(
      repo as unknown as Repository<Session>,
      redis as unknown as RedisService,
      client as unknown as ServiceClient,
      config,
    );
  });

  afterEach(() => {
    service.onApplicationShutdown();
    jest.useRealTimers();
  });

  /** Routes the upstream GET calls of `end` by path. */
  function upstream(responses: {
    stats?: SessionStatsDto;
    alerts?: number;
    patientFails?: boolean;
  }): void {
    client.get.mockImplementation((_base: string, path: string) => {
      if (path.endsWith('/stats')) return Promise.resolve(responses.stats ?? stats);
      if (path.endsWith('/alerts/count')) return Promise.resolve({ count: responses.alerts ?? 0 });
      if (responses.patientFails) return Promise.reject(new Error('patient-service down'));
      return Promise.resolve({
        id: 'patient-1',
        doctorId: doctor.id,
        baselineHeartRate: 65,
        baselineRespiratoryRate: null,
        baselineTidalVolume: null,
      });
    });
  }

  describe('start', () => {
    const baseline = {
      baselineHeartRate: 64,
      baselineRespiratoryRate: 14,
      baselineTidalVolume: 520,
    };
    beforeEach(() =>
      client.get.mockResolvedValue({ id: 'patient-1', doctorId: doctor.id, ...baseline }),
    );

    it('starts a session, routes the device to it and announces it', async () => {
      const session = await service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 });
      expect(session.status).toBe(SessionStatus.Active);
      expect(redis.setJson).toHaveBeenCalledWith('session:doctor:doctor-1', {
        sessionId: 'session-1',
        doctorId: 'doctor-1',
        patientId: 'patient-1',
      });
      expect(redis.publish).toHaveBeenCalledWith(
        REDIS_CHANNELS.sessions,
        expect.objectContaining({ patientId: 'patient-1' }),
      );
    });

    it('uses the booking in the same transaction, with its row locked', async () => {
      await service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 });
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ bookingId: 'booking-1', patientId: 'patient-1' }),
      );
      expect(bookings.findOne).toHaveBeenLastCalledWith({
        where: { id: 'booking-1' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(bookings.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: BookingStatus.Used, sessionId: 'session-1' }),
      );
    });

    it('does not find the booking of another doctor', async () => {
      bookings.findOne.mockResolvedValue(makeBooking(10, { doctorId: 'doctor-2' }));
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow('Booking not found');
      expect(client.get).not.toHaveBeenCalled();
    });

    it.each([
      BookingStatus.Held,
      BookingStatus.Used,
      BookingStatus.Cancelled,
      BookingStatus.Expired,
    ])('does not start from a %s booking', async (status) => {
      bookings.findOne.mockResolvedValue(makeBooking(10, { status }));
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('starts only once when two starts race', async () => {
      bookings.findOne
        .mockResolvedValueOnce(makeBooking())
        .mockResolvedValueOnce(makeBooking(10, { status: BookingStatus.Used }));
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it.each([
      ['16 minutes early', 16, false, false],
      ['15 minutes early', 15, false, true],
      ['during the slot', -59, false, true],
      ['after the slot', -60, false, false],
      ['days early on a demo server', 5000, true, true],
      ['after the slot on a demo server', -60, true, false],
    ])('checks the time: %s', async (_name, startsIn, demo, allowed) => {
      jest.useFakeTimers();
      if (demo) env.DEMO_MODE = 'true';
      bookings.findOne.mockResolvedValue(makeBooking(startsIn));
      const starting = service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 });
      if (allowed) await expect(starting).resolves.toMatchObject({ id: 'session-1' });
      else await expect(starting).rejects.toThrow(UnprocessableEntityException);
    });

    it('does not start a session for another doctor’s patient', async () => {
      client.get.mockResolvedValue({ id: 'patient-1', doctorId: 'doctor-2', ...baseline });
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow(NotFoundException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('looks the patient up as the doctor, so a deleted patient is not found', async () => {
      await service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 });
      // The internal route also returns deleted patients, so that old sessions show a name.
      expect(client.get).toHaveBeenCalledWith(expect.any(String), '/patients/patient-1', doctor);

      repo.save.mockClear();
      client.get.mockRejectedValue(new NotFoundException('Patient not found'));
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow(NotFoundException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('needs all three baseline vitals before the first session', async () => {
      client.get.mockResolvedValue({
        id: 'patient-1',
        doctorId: doctor.id,
        ...baseline,
        baselineTidalVolume: null,
      });
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('allows one live session per doctor', async () => {
      repo.exists.mockResolvedValueOnce(true);
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow('You already have a live session');
    });

    it('allows one live session per patient', async () => {
      repo.exists.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow('This patient already has a live session');
    });

    it('turns a unique-index race into 409', async () => {
      repo.save.mockRejectedValue(
        new QueryFailedError('INSERT', [], Object.assign(new Error('dup'), { code: '23505' })),
      );
      await expect(
        service.start(doctor, { bookingId: 'booking-1', o2Percentage: 12 }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('end', () => {
    it('stores the summary and the conclusion, and clears the device route', async () => {
      repo.findOne.mockResolvedValue(makeSession());
      redis.getJson.mockResolvedValue({
        sessionId: 'session-1',
        doctorId: doctor.id,
        patientId: 'patient-1',
      });
      upstream({ alerts: 2 });
      client.post.mockResolvedValue({ conclusion: 'Hypoxia tolerance normal, reaction normal' });

      const ended = await service.end('session-1', doctor);

      expect(ended.status).toBe(SessionStatus.Completed);
      expect(ended.summary).toMatchObject({
        totalMeasurements: 3,
        alertCount: 2,
        spo2: stats.spo2,
      });
      expect(ended.summary?.durationSeconds).toBeGreaterThanOrEqual(60);
      expect(ended.conclusion).toBe('Hypoxia tolerance normal, reaction normal');
      expect(client.post.mock.calls[0]?.[3]).toMatchObject({
        firstHeartRate: 70,
        baselineHeartRate: 65,
        finalSpo2: 85,
      });
      expect(redis.delete).toHaveBeenCalledWith('session:doctor:doctor-1');
    });

    it('ends only once when the timer and the doctor race', async () => {
      repo.findOne.mockResolvedValue(makeSession());
      upstream({});
      client.post.mockResolvedValue({ conclusion: 'x' });
      const [first, second] = await Promise.all([
        service.end('session-1', doctor),
        service.end('session-1', SERVICE_IDENTITY),
      ]);
      expect(first).toBe(second);
      expect(repo.save).toHaveBeenCalledTimes(1);
    });

    it('rejects ending a completed session', async () => {
      repo.findOne.mockResolvedValue(makeSession({ status: SessionStatus.Completed }));
      await expect(service.end('session-1', doctor)).rejects.toThrow(ConflictException);
    });

    it('still ends the session when analysis and patient lookups fail', async () => {
      repo.findOne.mockResolvedValue(makeSession());
      upstream({ patientFails: true });
      client.post.mockRejectedValue(new Error('analysis down'));
      const ended = await service.end('session-1', doctor);
      expect(ended.status).toBe(SessionStatus.Completed);
      expect(ended.conclusion).toBeNull();
    });

    it('skips the conclusion for a session without readings', async () => {
      repo.findOne.mockResolvedValue(makeSession());
      upstream({ stats: { ...stats, totalMeasurements: 0, first: null, last: null } });
      await service.end('session-1', doctor);
      expect(client.post).not.toHaveBeenCalled();
    });

    it('keeps the device route when it already points to another session', async () => {
      repo.findOne.mockResolvedValue(makeSession());
      redis.getJson.mockResolvedValue({
        sessionId: 'session-2',
        doctorId: doctor.id,
        patientId: 'p2',
      });
      upstream({});
      client.post.mockResolvedValue({ conclusion: 'x' });
      await service.end('session-1', doctor);
      expect(redis.delete).not.toHaveBeenCalled();
    });
  });

  describe('auto-end', () => {
    it('ends a planned session when the time is up', async () => {
      jest.useFakeTimers({ now: new Date('2026-12-19T10:00:00Z') });
      const session = makeSession({ startedAt: new Date(), plannedDurationSeconds: 120 });
      repo.find.mockResolvedValue([session]);
      repo.findOne.mockResolvedValue(session);
      upstream({});
      client.post.mockResolvedValue({ conclusion: 'x' });
      await service.onApplicationBootstrap();

      jest.advanceTimersByTime(119_000);
      expect(repo.findOne).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1_000);
      await jest.runOnlyPendingTimersAsync();
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: SessionStatus.Completed }),
      );
    });
  });

  describe('access', () => {
    it('lets a patient read their own session and hides others', async () => {
      repo.findOne.mockResolvedValue(makeSession());
      await expect(service.findAccessible('session-1', patientUser)).resolves.toBeDefined();
      await expect(
        service.findAccessible('session-1', { ...patientUser, patientId: 'patient-2' }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.findAccessible('session-1', { id: 'doctor-2', role: Role.Doctor, patientId: null }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
