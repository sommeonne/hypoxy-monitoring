import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type FindOptionsWhere } from 'typeorm';
import {
  AlertLevel,
  Role,
  REDIS_CHANNELS,
  type CountDto,
  type CriticalReading,
  type SessionDto,
} from '@hypoxy/contracts';
import {
  RedisService,
  SERVICE_IDENTITY,
  ServiceClient,
  serviceUrl,
  type AuthUser,
} from '@hypoxy/nest-common';
import { Alert, toAlertDto } from './alert.entity';
import type { AlertFilters } from './dto/alert-filters.dto';

const LIST_LIMIT = 500;

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    @InjectRepository(Alert) private readonly repo: Repository<Alert>,
    private readonly redis: RedisService,
    private readonly client: ServiceClient,
    private readonly config: ConfigService,
  ) {}

  /** Stores a critical reading once and notifies the doctor. Returns null for a duplicate. */
  async createFromReading(reading: CriticalReading): Promise<Alert | null> {
    if (await this.repo.exists({ where: { measurementId: reading.measurementId } })) return null;
    const session = await this.client.get<SessionDto>(
      serviceUrl(this.config, 'SESSION_SERVICE_URL'),
      `/sessions/${reading.sessionId}`,
      SERVICE_IDENTITY,
    );
    const alert = await this.repo.save(
      this.repo.create({
        patientId: reading.patientId,
        sessionId: reading.sessionId,
        doctorId: session.doctorId,
        measurementId: reading.measurementId,
        level: AlertLevel.Critical,
        values: reading.values,
        reasons: reading.reasons,
      }),
    );
    await this.redis.publish(REDIS_CHANNELS.alerts, toAlertDto(alert));
    this.logger.log({ alertId: alert.id, sessionId: alert.sessionId }, 'Alert stored');
    return alert;
  }

  /** A doctor sees the alerts of their sessions; a patient sees the alerts of their own sessions. */
  findForUser(user: AuthUser, filters: AlertFilters): Promise<Alert[]> {
    const where: FindOptionsWhere<Alert> =
      user.role === Role.Patient ? { patientId: user.patientId ?? '' } : { doctorId: user.id };
    if (filters.sessionId) where.sessionId = filters.sessionId;
    if (filters.patientId && user.role !== Role.Patient) where.patientId = filters.patientId;
    return this.repo.find({ where, order: { createdAt: 'DESC' }, take: LIST_LIMIT });
  }

  async countForSession(sessionId: string): Promise<CountDto> {
    return { count: await this.repo.count({ where: { sessionId } }) };
  }
}
