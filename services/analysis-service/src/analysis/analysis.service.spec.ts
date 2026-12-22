import type Redis from 'ioredis';
import {
  CRITICAL_ALERTS_STREAM,
  type CriticalReading,
  type MeasurementDto,
} from '@hypoxy/contracts';
import type { RedisService } from '@hypoxy/nest-common';
import { ALERT_COOLDOWN_SECONDS, AnalysisService, cooldownKey } from './analysis.service';

const normal: MeasurementDto = {
  id: 'm-1',
  sessionId: 'session-1',
  patientId: 'patient-1',
  spo2: 95,
  heartRate: 72,
  respiratoryRate: 14,
  tidalVolume: 500,
  o2Percentage: 12,
  createdAt: '2026-12-19T10:00:00.000Z',
};

/** In-memory stand-in for the two Redis commands the service uses. */
function fakeRedis(): { service: RedisService; xadd: jest.Mock; keys: Set<string> } {
  const keys = new Set<string>();
  const xadd = jest.fn().mockResolvedValue('1-0');
  const client = {
    xadd,
    set: jest.fn((key: string) => {
      if (keys.has(key)) return Promise.resolve(null);
      keys.add(key);
      return Promise.resolve('OK');
    }),
  } as unknown as Redis;
  return { service: { client } as unknown as RedisService, xadd, keys };
}

describe('AnalysisService', () => {
  it('ignores a normal reading', async () => {
    const redis = fakeRedis();
    await expect(new AnalysisService(redis.service).analyze(normal)).resolves.toBeNull();
    expect(redis.xadd).not.toHaveBeenCalled();
  });

  it('raises a critical reading with the reasons', async () => {
    const redis = fakeRedis();
    const reading = await new AnalysisService(redis.service).analyze({
      ...normal,
      spo2: 70,
      heartRate: 160,
    });
    expect(reading?.reasons).toEqual([
      'Oxygen saturation is critically low: 70.0%',
      'Heart rate is critically high: 160 bpm',
    ]);
    const args = redis.xadd.mock.calls[0] as unknown[];
    expect(args[0]).toBe(CRITICAL_ALERTS_STREAM);
    expect(JSON.parse(args.at(-1) as string) as CriticalReading).toMatchObject({
      sessionId: 'session-1',
      measurementId: 'm-1',
    });
  });

  it('does not repeat an alert for the same vital inside the cooldown', async () => {
    const redis = fakeRedis();
    const service = new AnalysisService(redis.service);
    await service.analyze({ ...normal, spo2: 70 });
    await expect(service.analyze({ ...normal, id: 'm-2', spo2: 69 })).resolves.toBeNull();
    expect(redis.xadd).toHaveBeenCalledTimes(1);
    expect(redis.keys.has(cooldownKey('session-1', 'spo2'))).toBe(true);
    expect(ALERT_COOLDOWN_SECONDS).toBe(30);
  });

  it('alerts again when another vital turns critical', async () => {
    const redis = fakeRedis();
    const service = new AnalysisService(redis.service);
    await service.analyze({ ...normal, spo2: 70 });
    const reading = await service.analyze({ ...normal, id: 'm-2', spo2: 70, heartRate: 30 });
    expect(reading?.reasons).toHaveLength(2);
    expect(redis.xadd).toHaveBeenCalledTimes(2);
  });
});
