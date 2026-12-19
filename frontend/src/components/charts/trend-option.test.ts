import { SessionStatus } from '@hypoxy/contracts';
import { describe, expect, it } from 'vitest';
import { makeSession } from '@/test/fixtures';
import { trendPoints } from './trend-option';

describe('trendPoints', () => {
  it('keeps completed sessions with a summary, oldest first', () => {
    const points = trendPoints([
      makeSession({ id: 'late', startedAt: '2026-12-10T10:00:00.000Z' }),
      makeSession({ id: 'live', status: SessionStatus.Active, summary: null }),
      makeSession({ id: 'early', startedAt: '2026-12-01T10:00:00.000Z' }),
      makeSession({ id: 'cancelled', status: SessionStatus.Cancelled }),
    ]);
    expect(points.map((point) => point.sessionId)).toEqual(['early', 'late']);
    expect(points[0]).toMatchObject({ label: '1 Dec', avgSpo2: 90, minSpo2: 84, avgHeartRate: 80 });
  });
});
