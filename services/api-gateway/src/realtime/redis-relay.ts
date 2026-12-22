import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type Redis from 'ioredis';
import {
  REDIS_CHANNELS,
  socketRooms,
  type AlertDto,
  type MeasurementDto,
  type RedisChannel,
  type SessionDto,
} from '@hypoxy/contracts';
import { createRedisClient } from '@hypoxy/nest-common';
import { EventsGateway, type HypoxyServer } from './events.gateway';

/** Sends one Redis message to the rooms that may see it. */
export function relay(server: HypoxyServer, channel: string, message: string): void {
  switch (channel as RedisChannel) {
    case REDIS_CHANNELS.measurements: {
      const measurement = JSON.parse(message) as MeasurementDto;
      server.to(socketRooms.session(measurement.sessionId)).emit('measurement:new', measurement);
      return;
    }
    case REDIS_CHANNELS.alerts: {
      const alert = JSON.parse(message) as AlertDto;
      if (alert.doctorId) server.to(socketRooms.doctor(alert.doctorId)).emit('alert:new', alert);
      return;
    }
    case REDIS_CHANNELS.sessions: {
      const session = JSON.parse(message) as SessionDto;
      server
        .to([
          socketRooms.doctor(session.doctorId),
          socketRooms.patient(session.patientId),
          socketRooms.session(session.id),
        ])
        .emit('session:updated', session);
      return;
    }
  }
}

@Injectable()
export class RedisRelay implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(RedisRelay.name);
  private subscriber: Redis | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly gateway: EventsGateway,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const subscriber = createRedisClient(this.config, 'gateway-relay');
    this.subscriber = subscriber;
    subscriber.on('message', (channel: string, message: string) => {
      try {
        relay(this.gateway.server, channel, message);
      } catch (error) {
        this.logger.error({ err: error, channel }, 'Could not relay an event');
      }
    });
    await subscriber.subscribe(...Object.values(REDIS_CHANNELS));
  }

  async onApplicationShutdown(): Promise<void> {
    await this.subscriber?.quit().catch(() => undefined);
  }
}
