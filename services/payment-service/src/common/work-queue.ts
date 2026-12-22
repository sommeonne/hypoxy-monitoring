import type { EntityManager } from 'typeorm';

const RETRY_SECONDS = [5, 30, 120, 600] as const;
const LAST_RETRY_SECONDS = 600;
/** Longer than any handler, so a row is free again only after a crash. */
const CLAIM_SECONDS = 60;

export const inSeconds = (seconds: number): Date => new Date(Date.now() + seconds * 1000);

export const retryAt = (attempts: number): Date =>
  inSeconds(RETRY_SECONDS[attempts - 1] ?? LAST_RETRY_SECONDS);

/**
 * Takes the next row whose `nextAt` has come, and moves `nextAt` on, so no transaction stays
 * open while the handler calls another service. A row with an empty `nextAt` is done. `table`
 * and `condition` are constants of the caller, never input.
 */
export async function claimNext(
  manager: EntityManager,
  table: 'webhook_events' | 'outbox' | 'refunds',
  condition = 'TRUE',
  parameters: readonly string[] = [],
): Promise<string | null> {
  // For an UPDATE the driver returns the rows and their number.
  const [rows] = await manager.query<[{ id: string }[], number]>(
    `UPDATE "${table}"
        SET "nextAt" = now() + interval '${String(CLAIM_SECONDS)} seconds', "attempts" = "attempts" + 1
      WHERE "id" = (
        SELECT "id" FROM "${table}" AS item
         WHERE item."nextAt" <= now() AND ${condition}
         ORDER BY item."nextAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING "id"`,
    [...parameters],
  );
  return rows[0]?.id ?? null;
}
