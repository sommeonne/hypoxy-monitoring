import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildDemoSessions, isDemoMode } from '@hypoxy/contracts';
import { Measurement } from '../measurements/measurement.entity';

const CHUNK = 500;

/** Seeds the readings of the demo sessions when DEMO_MODE=true. Safe to run on every start. */
@Injectable()
export class DemoSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoSeeder.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(Measurement) private readonly measurements: Repository<Measurement>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') })) return;
    for (const session of buildDemoSessions()) {
      if (await this.measurements.exists({ where: { sessionId: session.id } })) continue;
      const rows = session.measurements.map((m) =>
        this.measurements.create({
          id: m.id,
          sessionId: session.id,
          patientId: session.patientId,
          spo2: m.spo2,
          heartRate: m.heartRate,
          respiratoryRate: m.respiratoryRate,
          tidalVolume: m.tidalVolume ?? null,
          o2Percentage: m.o2Percentage ?? null,
          createdAt: new Date(m.createdAt),
        }),
      );
      for (let i = 0; i < rows.length; i += CHUNK)
        await this.measurements.insert(rows.slice(i, i + CHUNK));
    }
    this.logger.log('Demo readings are ready');
  }
}
