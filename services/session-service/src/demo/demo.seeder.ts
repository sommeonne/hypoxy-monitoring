import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  DEMO_PATIENTS,
  DEMO_USERS,
  SessionStatus,
  buildDemoSessions,
  concludeSession,
  isDemoMode,
  metricStats,
} from '@hypoxy/contracts';
import { Session } from '../sessions/session.entity';

/** Seeds completed demo sessions when DEMO_MODE=true. Safe to run on every start. */
@Injectable()
export class DemoSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoSeeder.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') })) return;
    for (const demo of buildDemoSessions()) {
      if (await this.sessions.exists({ where: { id: demo.id } })) continue;
      const startedAt = new Date(demo.startedAt);
      const endedAt = new Date(demo.endedAt);
      const values = demo.measurements;
      const first = values[0];
      const last = values.at(-1);
      const patient = DEMO_PATIENTS.find((p) => p.id === demo.patientId);
      const conclusion = concludeSession({
        finalSpo2: last?.spo2 ?? null,
        finalHeartRate: last?.heartRate ?? null,
        finalRespiratoryRate: last?.respiratoryRate ?? null,
        finalTidalVolume: last?.tidalVolume ?? null,
        o2Percentage: demo.o2Percentage,
        firstHeartRate: first?.heartRate ?? null,
        firstRespiratoryRate: first?.respiratoryRate ?? null,
        firstTidalVolume: first?.tidalVolume ?? null,
        baselineHeartRate: patient?.baselineHeartRate ?? null,
        baselineRespiratoryRate: patient?.baselineRespiratoryRate ?? null,
        baselineTidalVolume: patient?.baselineTidalVolume ?? null,
      });
      await this.sessions.save(
        this.sessions.create({
          id: demo.id,
          patientId: demo.patientId,
          doctorId: DEMO_USERS.doctor.id,
          status: SessionStatus.Completed,
          startedAt,
          endedAt,
          o2Percentage: demo.o2Percentage,
          plannedDurationSeconds: Math.round((endedAt.getTime() - startedAt.getTime()) / 1000),
          notes: demo.notes,
          conclusion,
          summary: {
            durationSeconds: Math.round((endedAt.getTime() - startedAt.getTime()) / 1000),
            totalMeasurements: values.length,
            alertCount: 0,
            spo2: metricStats(values.map((m) => m.spo2)),
            heartRate: metricStats(values.map((m) => m.heartRate)),
            respiratoryRate: metricStats(values.map((m) => m.respiratoryRate)),
            tidalVolume: metricStats(values.map((m) => m.tidalVolume)),
          },
        }),
      );
    }
    this.logger.log('Demo sessions are ready');
  }
}
