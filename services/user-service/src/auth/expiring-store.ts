import { randomBytes } from 'node:crypto';

interface Entry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Short-lived values behind random keys: sign-in codes and registration tickets. In memory,
 * because user-service runs as one instance. The size limit keeps a flood of unfinished
 * sign-ins from growing it without end.
 */
export class ExpiringStore<T> {
  private readonly entries = new Map<string, Entry<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxSize: number,
  ) {}

  /** Stores the value and returns its key, or null when the store is full. */
  add(value: T, now = Date.now()): string | null {
    this.dropExpired(now);
    if (this.entries.size >= this.maxSize) return null;
    const key = randomBytes(32).toString('hex');
    this.entries.set(key, { value, expiresAt: now + this.ttlMs });
    return key;
  }

  /** The value while it is fresh, else null. Reading does not remove it. */
  get(key: string, now = Date.now()): T | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt < now) {
      this.entries.delete(key);
      return null;
    }
    return entry.value;
  }

  /** Returns the fresh value and removes it, so the key works only once. */
  take(key: string, now = Date.now()): T | null {
    const value = this.get(key, now);
    this.entries.delete(key);
    return value;
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  private dropExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt < now) this.entries.delete(key);
    }
  }
}
