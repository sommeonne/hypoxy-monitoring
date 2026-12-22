import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  nowSeconds,
  type SessionExtras,
  type StoredEvent,
  type StubIntent,
  type StubRefund,
  type StubSession,
} from './model';

export interface StoredAnswer {
  fingerprint: string;
  status: number;
  body: unknown;
  created: number;
}

interface Data {
  sessions: Record<string, StubSession>;
  extras: Record<string, SessionExtras>;
  intents: Record<string, StubIntent>;
  refunds: Record<string, StubRefund>;
  events: StoredEvent[];
  answers: Record<string, StoredAnswer>;
}

const KEEP_SECONDS = 40 * 24 * 60 * 60;
/** Stripe can forget a key after 24 hours. */
const KEEP_ANSWER_SECONDS = 24 * 60 * 60;

const empty = (): Data => ({
  sessions: {},
  extras: {},
  intents: {},
  refunds: {},
  events: [],
  answers: {},
});

/**
 * All data in memory, and in one file after each change. A restart of the demo must not lose
 * an open page or a refund. One process writes it, so a database would only add weight.
 */
@Injectable()
export class Store {
  private readonly logger = new Logger(Store.name);
  private readonly path: string;
  data: Data;

  constructor(config: ConfigService) {
    this.path = config.get<string>('STUB_DATA_FILE', '/data/stub.json');
    this.data = this.read();
  }

  save(): void {
    mkdirSync(dirname(this.path), { recursive: true });
    const temporary = `${this.path}.tmp`;
    writeFileSync(temporary, JSON.stringify(this.data));
    renameSync(temporary, this.path);
  }

  clear(): void {
    this.data = empty();
    this.save();
  }

  private read(): Data {
    let text: string;
    try {
      text = readFileSync(this.path, 'utf8');
    } catch {
      return empty();
    }
    try {
      // Only this class writes the file, so its shape is known.
      return prune({ ...empty(), ...(JSON.parse(text) as Partial<Data>) });
    } catch (error) {
      this.logger.warn({ err: error }, 'The data file cannot be read. Starting empty.');
      return empty();
    }
  }
}

function prune(data: Data): Data {
  const young = <T extends { created: number }>(
    items: Record<string, T>,
    keep: number,
  ): Record<string, T> =>
    Object.fromEntries(
      Object.entries(items).filter(([, item]) => nowSeconds() - item.created < keep),
    );
  const sessions = young(data.sessions, KEEP_SECONDS);
  return {
    sessions,
    extras: Object.fromEntries(Object.entries(data.extras).filter(([id]) => id in sessions)),
    intents: young(data.intents, KEEP_SECONDS),
    refunds: young(data.refunds, KEEP_SECONDS),
    events: data.events.filter(({ event }) => nowSeconds() - event.created < KEEP_SECONDS),
    answers: young(data.answers, KEEP_ANSWER_SECONDS),
  };
}
