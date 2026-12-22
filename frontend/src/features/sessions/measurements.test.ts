import { describe, expect, it } from 'vitest';
import { makeMeasurement } from '@/test/fixtures';
import { latestMeasurement, mergeMeasurement } from './measurements';

const at = (id: string, second: number) =>
  makeMeasurement({ id, createdAt: new Date(Date.UTC(2026, 11, 1, 10, 0, second)).toISOString() });

describe('mergeMeasurement', () => {
  it('appends newer readings', () => {
    expect(mergeMeasurement([at('a', 0)], at('b', 2)).map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('puts a late reading in time order', () => {
    expect(mergeMeasurement([at('a', 0), at('c', 4)], at('b', 2)).map((m) => m.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('ignores a reading it already has', () => {
    const list = [at('a', 0), at('b', 2)];
    const merged = mergeMeasurement(list, at('b', 2));
    expect(merged.map((m) => m.id)).toEqual(['a', 'b']);
    expect(merged).not.toBe(list);
  });

  it('keeps every reading, not only the last minute', () => {
    let list = [at('m0', 0)];
    for (let i = 1; i < 500; i += 1) list = mergeMeasurement(list, at(`m${String(i)}`, i));
    expect(list).toHaveLength(500);
    expect(latestMeasurement(list)?.id).toBe('m499');
  });
});
