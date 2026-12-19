import { buildDemoSessions, metricStats } from './index';
import { evaluateVitals, formatVital } from './vitals';
import { ageOn } from './patients';
import { formatDuration, elapsedSeconds } from './sessions';
import { initials, fullName } from './users';
import { isRole, isUserRole } from './roles';

describe('evaluateVitals', () => {
  it('returns no anomalies for normal readings', () => {
    expect(
      evaluateVitals({ spo2: 96, heartRate: 72, respiratoryRate: 16, tidalVolume: 500 }),
    ).toEqual([]);
  });

  it('flags every vital outside its critical limits', () => {
    const anomalies = evaluateVitals({
      spo2: 74,
      heartRate: 151,
      respiratoryRate: 7,
      tidalVolume: 901,
    });
    expect(anomalies.map((a) => [a.key, a.direction])).toEqual([
      ['spo2', 'below'],
      ['heartRate', 'above'],
      ['respiratoryRate', 'below'],
      ['tidalVolume', 'above'],
    ]);
  });

  it('treats the limits themselves as normal', () => {
    expect(
      evaluateVitals({ spo2: 75, heartRate: 40, respiratoryRate: 30, tidalVolume: 250 }),
    ).toEqual([]);
  });

  it('ignores missing and non-finite values', () => {
    expect(evaluateVitals({ spo2: null, heartRate: Number.NaN })).toEqual([]);
  });

  it('never flags the inhaled O2 setting', () => {
    expect(evaluateVitals({ o2Percentage: 9 })).toEqual([]);
  });
});

describe('formatVital', () => {
  it('formats with the unit and the configured decimals', () => {
    expect(formatVital('spo2', 92.345)).toBe('92.3%');
    expect(formatVital('heartRate', 71.6)).toBe('72 bpm');
    expect(formatVital('respiratoryRate', 16)).toBe('16.0/min');
  });

  it('shows a dash for an empty value', () => {
    expect(formatVital('tidalVolume', null)).toBe('—');
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '00:00'],
    [59, '00:59'],
    [61, '01:01'],
    [3600, '1:00:00'],
    [-75, '-01:15'],
  ])('formats %d seconds as %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('elapsedSeconds', () => {
  it('counts to the end date when there is one', () => {
    expect(elapsedSeconds('2026-01-01T10:00:00Z', '2026-01-01T10:02:30Z')).toBe(150);
  });

  it('counts to now for a running session and never goes negative', () => {
    const now = new Date('2026-01-01T10:00:10Z').getTime();
    expect(elapsedSeconds('2026-01-01T10:00:00Z', null, now)).toBe(10);
    expect(elapsedSeconds('2026-01-01T10:00:20Z', null, now)).toBe(0);
  });
});

describe('ageOn', () => {
  it('counts full years and respects the birthday', () => {
    expect(ageOn('1990-06-15', new Date(2026, 5, 14))).toBe(35);
    expect(ageOn('1990-06-15', new Date(2026, 5, 15))).toBe(36);
  });

  it('returns NaN for an invalid date', () => {
    expect(ageOn('not-a-date')).toBeNaN();
  });
});

describe('names', () => {
  it('builds initials and full names', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('')).toBe('?');
    expect(fullName({ firstName: 'Ada', lastName: '' })).toBe('Ada');
  });
});

describe('role guards', () => {
  it('accepts only known roles', () => {
    expect(isUserRole('patient')).toBe(true);
    expect(isUserRole('service')).toBe(false);
    expect(isRole('service')).toBe(true);
    expect(isRole('root')).toBe(false);
  });
});

describe('metricStats', () => {
  it('ignores missing values and rounds', () => {
    expect(metricStats([1, 2, null, 2, undefined])).toEqual({ avg: 1.7, min: 1, max: 2 });
  });

  it('returns nulls without values', () => {
    expect(metricStats([null])).toEqual({ avg: null, min: null, max: null });
  });
});

describe('buildDemoSessions', () => {
  it('is deterministic and keeps readings in order', () => {
    const now = new Date('2026-12-19T12:00:00Z');
    const first = buildDemoSessions(now);
    expect(buildDemoSessions(now)).toEqual(first);
    for (const session of first) {
      const times = session.measurements.map((m) => m.createdAt);
      expect([...times].sort()).toEqual(times);
      expect(session.endedAt > session.startedAt).toBe(true);
    }
  });
});
