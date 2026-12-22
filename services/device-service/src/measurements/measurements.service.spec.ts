import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository, SelectQueryBuilder } from 'typeorm';
import { REDIS_CHANNELS, Role } from '@hypoxy/contracts';
import type { AuthUser, RedisService, ServiceClient } from '@hypoxy/nest-common';
import { MeasurementsService } from './measurements.service';
import { Measurement } from './measurement.entity';

const doctor: AuthUser = { id: 'doctor-1', role: Role.Doctor, patientId: null };

function makeMeasurement(overrides: Partial<Measurement> = {}): Measurement {
  return Object.assign(new Measurement(), {
    id: 'm-1',
    sessionId: 'session-1',
    patientId: 'patient-1',
    spo2: 95,
    heartRate: 70,
    respiratoryRate: 14,
    tidalVolume: null,
    o2Percentage: 12,
    createdAt: new Date('2026-12-19T10:00:00Z'),
    ...overrides,
  });
}

describe('MeasurementsService', () => {
  let repo: jest.Mocked<
    Pick<Repository<Measurement>, 'save' | 'create' | 'find' | 'findOne' | 'createQueryBuilder'>
  >;
  let redis: jest.Mocked<Pick<RedisService, 'getJson' | 'publish'>>;
  let client: jest.Mocked<Pick<ServiceClient, 'get'>>;
  let service: MeasurementsService;

  beforeEach(() => {
    repo = {
      save: jest.fn((entity: Measurement) => Promise.resolve(makeMeasurement(entity))),
      create: jest.fn((data: Partial<Measurement>) => Object.assign(new Measurement(), data)),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as unknown as typeof repo;
    redis = { getJson: jest.fn(), publish: jest.fn() };
    client = { get: jest.fn() };
    service = new MeasurementsService(
      repo as unknown as Repository<Measurement>,
      redis as unknown as RedisService,
      client as unknown as ServiceClient,
      { get: jest.fn() } as unknown as ConfigService,
    );
  });

  it('drops a reading when the doctor has no live session', async () => {
    redis.getJson.mockResolvedValue(null);
    await expect(
      service.record(doctor, { spo2: 95, heartRate: 70, respiratoryRate: 14 }),
    ).resolves.toBeNull();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('stores a reading in the live session and publishes it', async () => {
    redis.getJson.mockResolvedValue({
      sessionId: 'session-1',
      doctorId: 'doctor-1',
      patientId: 'patient-1',
    });
    const saved = await service.record(doctor, { spo2: 91, heartRate: 88, respiratoryRate: 17 });
    expect(saved).toMatchObject({
      sessionId: 'session-1',
      patientId: 'patient-1',
      tidalVolume: null,
    });
    expect(redis.publish).toHaveBeenCalledWith(
      REDIS_CHANNELS.measurements,
      expect.objectContaining({ spo2: 91, createdAt: '2026-12-19T10:00:00.000Z' }),
    );
  });

  it('asks session-service with the caller identity before it returns readings', async () => {
    client.get.mockRejectedValue(new NotFoundException('Session not found'));
    const stranger: AuthUser = { id: 'u', role: Role.Patient, patientId: 'patient-9' };
    await expect(service.findForSession('session-1', stranger)).rejects.toThrow(NotFoundException);
    expect(client.get).toHaveBeenCalledWith(expect.any(String), '/sessions/session-1', stranger);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('returns readings oldest first', async () => {
    client.get.mockResolvedValue({});
    await service.findForSession('session-1', doctor);
    expect(repo.find).toHaveBeenCalledWith({
      where: { sessionId: 'session-1' },
      order: { createdAt: 'ASC' },
    });
  });

  it('parses the aggregate row into numbers', async () => {
    const builder = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({
        total: '2',
        avgSpo2: '90.25',
        minSpo2: '85',
        maxSpo2: '95.5',
        avgHeartRate: '80',
        minHeartRate: '70',
        maxHeartRate: '90',
        avgRespiratoryRate: '15',
        minRespiratoryRate: '14',
        maxRespiratoryRate: '16',
        avgTidalVolume: null,
        minTidalVolume: null,
        maxTidalVolume: null,
      }),
    };
    repo.createQueryBuilder.mockReturnValue(builder as unknown as SelectQueryBuilder<Measurement>);
    repo.findOne
      .mockResolvedValueOnce(makeMeasurement({ spo2: 95.5 }))
      .mockResolvedValueOnce(makeMeasurement({ spo2: 85 }));

    const stats = await service.statsForSession('session-1');

    expect(stats).toEqual({
      totalMeasurements: 2,
      spo2: { avg: 90.3, min: 85, max: 95.5 },
      heartRate: { avg: 80, min: 70, max: 90 },
      respiratoryRate: { avg: 15, min: 14, max: 16 },
      tidalVolume: { avg: null, min: null, max: null },
      first: { spo2: 95.5, heartRate: 70, respiratoryRate: 14, tidalVolume: null },
      last: { spo2: 85, heartRate: 70, respiratoryRate: 14, tidalVolume: null },
    });
  });
});
