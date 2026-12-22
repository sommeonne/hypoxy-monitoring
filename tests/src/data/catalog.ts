import { E2E_PREFIX, uniqueToken } from './unique';

/** A specialization name no other test uses. */
export function uniqueSpecializationName(): string {
  return `${E2E_PREFIX} specialization ${uniqueToken()}`;
}

/**
 * Group numbers are 1 to 999 and unique, so parallel workers must not pick the same one.
 * Each parallel worker gets its own block of 100 numbers above the seeded groups.
 */
export function groupNumberFor(parallelIndex: number): number {
  const block = 100 + (parallelIndex % 9) * 100;
  return block + Math.floor(Math.random() * 100);
}
