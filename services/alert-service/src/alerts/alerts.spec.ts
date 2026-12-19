import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { REDIS_CHANNELS, Role, type CriticalReading } from '@hypoxy/contracts';
import type { AuthUser, RedisService, ServiceClient } from '@hypoxy/nest-common';
import { AlertsService } from './alerts.service';
import { Alert } from './alert.entity';
import {
  AlertStreamConsumer,
  MAX_ATTEMPTS,
  parseEntries,
  readPayload,
  type StreamEntry,
} from './alert-stream.consumer';

const reading: CriticalReading = {
  patientId: 'patient-1',
  sessionId: 'session-1',
  measurementId: 'm-1',
  values: { spo2: 70 },
  reasons: ['Oxygen saturation is critically low: 70.0%'],
};

const entry: StreamEntry = ['1-0', ['payload', JSON.stringify(reading)]];

describe('AlertsService', () => {
  let repo: jest.Mocked<Pick<Repository<Alert>, 'exists' | 'save' | 'create' | 'find' | 'count'>>;
  let redis: jest.Mocked<Pick<RedisService, 'publish'>>;
  let client: jest.Mocked<Pick<ServiceClient, 'get'>>;
  let service: AlertsService;

  beforeEach(() => {
    repo = {
      exists: jest.fn().mockResolvedValue(false),
      save: jest.fn((alert: Alert) =>
        Promise.resolve(Object.assign(new Alert(), alert, { id: 'a-1', createdAt: new Date() })),
      ),
      create: jest.fn((data: Partial<Alert>) => Object.assign(new Alert(), data)),
      find: jest.fn().mockResolvedValue([]),
      count: jest.fn(),
    } as unknown as typeof repo;
    redis = { publish: jest.fn() };
    client = { get: jest.fn().mockResolvedValue({ doctorId: 'doctor-1' }) };
    service = new AlertsService(
      repo as unknown as Repository<Alert>,
      redis as unknown as RedisService,
      client as unknown as ServiceClient,
      { get: jest.fn() } as unknown as ConfigService,
    );
  });

  it('stores the alert for the session’s doctor and publishes it', async () => {
    const alert = await service.createFromReading(reading);
    expect(alert).toMatchObject({ doctorId: 'doctor-1', reasons: reading.reasons });
    expect(redis.publish).toHaveBeenCalledWith(
      REDIS_CHANNELS.alerts,
      expect.objectContaining({ id: 'a-1' }),
    );
  });

  it('skips a reading that already has an alert', async () => {
    repo.exists.mockResolvedValue(true);
    await expect(service.createFromReading(reading)).resolves.toBeNull();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('lists only the doctor’s own alerts', async () => {
    const doctor: AuthUser = { id: 'doctor-1', role: Role.Doctor, patientId: null };
    await service.findForUser(doctor, { sessionId: 'session-1' });
    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { doctorId: 'doctor-1', sessionId: 'session-1' } }),
    );
  });

  it('limits a patient to their own alerts, whatever filter they send', async () => {
    const patient: AuthUser = { id: 'user-3', role: Role.Patient, patientId: 'patient-1' };
    await service.findForUser(patient, { patientId: 'patient-2' });
    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { patientId: 'patient-1' } }),
    );
  });
});

describe('AlertStreamConsumer', () => {
  function setup(create: jest.Mock): { consumer: AlertStreamConsumer; redis: { xack: jest.Mock } } {
    const consumer = new AlertStreamConsumer(
      { get: jest.fn() } as unknown as ConfigService,
      { createFromReading: create } as unknown as AlertsService,
    );
    return { consumer, redis: { xack: jest.fn() } };
  }

  it('acknowledges an entry after the alert is stored', async () => {
    const { consumer, redis } = setup(jest.fn().mockResolvedValue({}));
    await consumer.process(redis, entry);
    expect(redis.xack).toHaveBeenCalledWith('critical-alerts', 'alert-processors', '1-0');
  });

  it('keeps a failed entry for a retry, then drops it after the last try', async () => {
    const { consumer, redis } = setup(
      jest.fn().mockRejectedValue(new Error('session-service down')),
    );
    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
      await consumer.process(redis, entry);
    }
    expect(redis.xack).not.toHaveBeenCalled();
    await consumer.process(redis, entry);
    expect(redis.xack).toHaveBeenCalledTimes(1);
  });

  it('parses stream replies defensively', () => {
    expect(parseEntries(null)).toEqual([]);
    expect(parseEntries([entry, ['bad']])).toEqual([entry]);
    expect(readPayload(entry[1])).toEqual(reading);
    expect(() => readPayload(['other', 'x'])).toThrow('no payload');
  });
});
