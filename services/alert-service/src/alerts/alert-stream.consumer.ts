import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hostname } from 'node:os';
import type Redis from 'ioredis';
import { CRITICAL_ALERTS_STREAM, type CriticalReading } from '@hypoxy/contracts';
import { createRedisClient } from '@hypoxy/nest-common';
import { AlertsService } from './alerts.service';

export const CONSUMER_GROUP = 'alert-processors';
const BLOCK_MS = 2_000;
const BATCH = 20;
/** Entries that stay unacknowledged this long are claimed again and retried. */
const RETRY_IDLE_MS = 15_000;
/** After this many failed tries an entry is dropped, so one bad entry cannot block the stream. */
export const MAX_ATTEMPTS = 5;

export type StreamEntry = [id: string, fields: string[]];

/** Reads `[id, [field, value, ...]]` entries out of an XREADGROUP or XAUTOCLAIM reply. */
export function parseEntries(reply: unknown): StreamEntry[] {
  if (!Array.isArray(reply)) return [];
  return reply.filter(
    (entry): entry is StreamEntry =>
      Array.isArray(entry) && typeof entry[0] === 'string' && Array.isArray(entry[1]),
  );
}

export function readPayload(fields: string[]): CriticalReading {
  const index = fields.indexOf('payload');
  const raw = index >= 0 ? fields[index + 1] : undefined;
  if (raw === undefined) throw new Error('Stream entry has no payload');
  return JSON.parse(raw) as CriticalReading;
}

/**
 * Consumes the critical-alerts stream with a consumer group: every entry is acknowledged only
 * after the alert is stored, so a crash or a failed call to session-service retries it.
 */
@Injectable()
export class AlertStreamConsumer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(AlertStreamConsumer.name);
  private readonly consumer = `${hostname()}-${process.pid}`;
  private readonly attempts = new Map<string, number>();
  private redis: Redis | null = null;
  private running = false;
  private loop: Promise<void> | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly alerts: AlertsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    this.redis = createRedisClient(this.config, 'alert-consumer');
    await this.redis
      .xgroup('CREATE', CRITICAL_ALERTS_STREAM, CONSUMER_GROUP, '0', 'MKSTREAM')
      .catch((error: unknown) => {
        if (!(error instanceof Error && error.message.includes('BUSYGROUP'))) throw error;
      });
    this.running = true;
    this.loop = this.run();
  }

  async onApplicationShutdown(): Promise<void> {
    this.running = false;
    this.redis?.disconnect();
    await this.loop?.catch(() => undefined);
  }

  /** A getter, so the loop re-reads the flag after each await. */
  private get stopped(): boolean {
    return !this.running;
  }

  /** Handles one entry. Exposed for tests. */
  async process(redis: Pick<Redis, 'xack'>, [id, fields]: StreamEntry): Promise<void> {
    try {
      await this.alerts.createFromReading(readPayload(fields));
      await redis.xack(CRITICAL_ALERTS_STREAM, CONSUMER_GROUP, id);
      this.attempts.delete(id);
    } catch (error) {
      const tries = (this.attempts.get(id) ?? 0) + 1;
      if (tries >= MAX_ATTEMPTS) {
        this.logger.error(
          { err: error, entryId: id },
          `Dropping a stream entry after ${tries} failed tries`,
        );
        await redis.xack(CRITICAL_ALERTS_STREAM, CONSUMER_GROUP, id);
        this.attempts.delete(id);
        return;
      }
      this.attempts.set(id, tries);
      this.logger.warn(
        { err: error, entryId: id, tries },
        'Alert entry failed; it will be retried',
      );
    }
  }

  private async run(): Promise<void> {
    const redis = this.redis;
    if (!redis) return;
    while (this.running) {
      try {
        const reclaimed = await redis.xautoclaim(
          CRITICAL_ALERTS_STREAM,
          CONSUMER_GROUP,
          this.consumer,
          RETRY_IDLE_MS,
          '0-0',
          'COUNT',
          BATCH,
        );
        for (const entry of parseEntries(reclaimed[1])) await this.process(redis, entry);

        const reply = (await redis.xreadgroup(
          'GROUP',
          CONSUMER_GROUP,
          this.consumer,
          'COUNT',
          BATCH,
          'BLOCK',
          BLOCK_MS,
          'STREAMS',
          CRITICAL_ALERTS_STREAM,
          '>',
        )) as [string, unknown][] | null;
        for (const [, entries] of reply ?? []) {
          for (const entry of parseEntries(entries)) await this.process(redis, entry);
        }
      } catch (error) {
        if (this.stopped) return;
        this.logger.error({ err: error }, 'Reading the alert stream failed');
        await new Promise((resolve) => setTimeout(resolve, 1_000));
      }
    }
  }
}
