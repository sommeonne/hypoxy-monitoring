import { describe, expect, it } from 'vitest';
import { startSessionSchema } from './start-session-schema';

describe('startSessionSchema', () => {
  it('reads O₂ and minutes', () => {
    expect(startSessionSchema.parse({ o2Percentage: '12.5', plannedMinutes: '15' })).toEqual({
      o2Percentage: 12.5,
      plannedMinutes: 15,
    });
  });

  it('treats an empty length as no limit', () => {
    expect(
      startSessionSchema.parse({ o2Percentage: '14', plannedMinutes: '' }).plannedMinutes,
    ).toBeNull();
  });

  it('keeps O₂ in the hypoxic range and the length under two hours', () => {
    const result = startSessionSchema.safeParse({ o2Percentage: '30', plannedMinutes: '500' });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Use at most 22 %',
      'Use at most 120 minutes',
    ]);
  });
});
