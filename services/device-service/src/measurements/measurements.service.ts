import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  REDIS_CHANNELS,
  activeSessionKey,
  metricStats,
  type ActiveSessionPointer,
  type MeasurementInput,
  type SessionDto,
  type SessionStatsDto,
  type VitalsSnapshot,
} from '@hypoxy/contracts';
import { RedisService, ServiceClient, serviceUrl, type AuthUser } from '@hypoxy/nest-common';
import { Measurement, toMeasurementDto } from './measurement.entity';

interface StatsRow {
  total: string;
  avgSpo2: string | null;
  minSpo2: string | null;
  maxSpo2: string | null;
  avgHeartRate: string | null;
  minHeartRate: string | null;
  maxHeartRate: string | null;
  avgRespiratoryRate: string | null;
  minRespiratoryRate: string | null;
  maxRespiratoryRate: string | null;
  avgTidalVolume: string | null;
  minTidalVolume: string | null;
  maxTidalVolume: string | null;
}

@Injectable()
export class MeasurementsService {
  constructor(
    @InjectRepository(Measurement) private readonly repo: Repository<Measurement>,
    private readonly redis: RedisService,
    private readonly client: ServiceClient,
    private readonly config: ConfigService,
  ) {}

  /** Stores a reading in the doctor's live session. Returns null when no session is live. */
  async record(doctor: AuthUser, input: MeasurementInput): Promise<Measurement | null> {
    const pointer = await this.redis.getJson<ActiveSessionPointer>(activeSessionKey(doctor.id));
    if (!pointer) return null;
    const saved = await this.repo.save(
      this.repo.create({
        sessionId: pointer.sessionId,
        patientId: pointer.patientId,
        spo2: input.spo2,
        heartRate: input.heartRate,
        respiratoryRate: input.respiratoryRate,
        tidalVolume: input.tidalVolume ?? null,
        o2Percentage: input.o2Percentage ?? null,
      }),
    );
    await this.redis.publish(REDIS_CHANNELS.measurements, toMeasurementDto(saved));
    return saved;
  }

  /** Readings of a session, oldest first. Session-service decides whether the caller may see it. */
  async findForSession(sessionId: string, user: AuthUser): Promise<Measurement[]> {
    await this.client.get<SessionDto>(
      serviceUrl(this.config, 'SESSION_SERVICE_URL'),
      `/sessions/${sessionId}`,
      user,
    );
    return this.repo.find({ where: { sessionId }, order: { createdAt: 'ASC' } });
  }

  async statsForSession(sessionId: string): Promise<SessionStatsDto> {
    const row = await this.repo
      .createQueryBuilder('m')
      .select('COUNT(*)', 'total')
      .addSelect('AVG(m.spo2)', 'avgSpo2')
      .addSelect('MIN(m.spo2)', 'minSpo2')
      .addSelect('MAX(m.spo2)', 'maxSpo2')
      .addSelect('AVG(m.heartRate)', 'avgHeartRate')
      .addSelect('MIN(m.heartRate)', 'minHeartRate')
      .addSelect('MAX(m.heartRate)', 'maxHeartRate')
      .addSelect('AVG(m.respiratoryRate)', 'avgRespiratoryRate')
      .addSelect('MIN(m.respiratoryRate)', 'minRespiratoryRate')
      .addSelect('MAX(m.respiratoryRate)', 'maxRespiratoryRate')
      .addSelect('AVG(m.tidalVolume)', 'avgTidalVolume')
      .addSelect('MIN(m.tidalVolume)', 'minTidalVolume')
      .addSelect('MAX(m.tidalVolume)', 'maxTidalVolume')
      .where('m.sessionId = :sessionId', { sessionId })
      .getRawOne<StatsRow>();

    const [first, last] = await Promise.all([
      this.repo.findOne({ where: { sessionId }, order: { createdAt: 'ASC' } }),
      this.repo.findOne({ where: { sessionId }, order: { createdAt: 'DESC' } }),
    ]);

    return {
      totalMeasurements: row ? Number(row.total) : 0,
      spo2: stats(row?.avgSpo2, row?.minSpo2, row?.maxSpo2),
      heartRate: stats(row?.avgHeartRate, row?.minHeartRate, row?.maxHeartRate),
      respiratoryRate: stats(
        row?.avgRespiratoryRate,
        row?.minRespiratoryRate,
        row?.maxRespiratoryRate,
      ),
      tidalVolume: stats(row?.avgTidalVolume, row?.minTidalVolume, row?.maxTidalVolume),
      first: snapshot(first),
      last: snapshot(last),
    };
  }
}

function stats(
  avg?: string | null,
  min?: string | null,
  max?: string | null,
): SessionStatsDto['spo2'] {
  const toNumber = (value?: string | null): number | null =>
    value === null || value === undefined ? null : Number(value);
  const parsed = metricStats([toNumber(avg)]);
  return { avg: parsed.avg, min: toNumber(min), max: toNumber(max) };
}

function snapshot(measurement: Measurement | null): VitalsSnapshot | null {
  if (!measurement) return null;
  return {
    spo2: measurement.spo2,
    heartRate: measurement.heartRate,
    respiratoryRate: measurement.respiratoryRate,
    tidalVolume: measurement.tidalVolume,
  };
}
