import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type Redis from 'ioredis';
import { REDIS_CHANNELS, type MeasurementDto } from '@hypoxy/contracts';
import { createRedisClient } from '@hypoxy/nest-common';
import { AnalysisService } from './analysis.service';

/** Listens to live readings. A subscribed Redis connection cannot run other commands, so it has its own. */
@Injectable()
export class MeasurementSubscriber implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(MeasurementSubscriber.name);
  private subscriber: Redis | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly analysis: AnalysisService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const subscriber = createRedisClient(this.config, 'analysis-subscriber');
    this.subscriber = subscriber;
    subscriber.on('message', (channel: string, message: string) => {
      if (channel !== REDIS_CHANNELS.measurements) return;
      void this.handle(message);
    });
    await subscriber.subscribe(REDIS_CHANNELS.measurements);
    this.logger.log(`Listening on "${REDIS_CHANNELS.measurements}"`);
  }

  async handle(message: string): Promise<void> {
    try {
      await this.analysis.analyze(JSON.parse(message) as MeasurementDto);
    } catch (error) {
      this.logger.error({ err: error }, 'Could not analyze a reading');
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.subscriber?.quit().catch(() => undefined);
  }
}
