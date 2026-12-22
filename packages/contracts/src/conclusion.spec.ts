import { bodyReaction, concludeSession, hypoxiaTolerance } from './conclusion';
import type { ConcludeInput } from './internal';

const base: ConcludeInput = {
  finalSpo2: 90,
  finalHeartRate: 70,
  finalRespiratoryRate: 15,
  finalTidalVolume: null,
  o2Percentage: 12,
  firstHeartRate: 68,
  firstRespiratoryRate: 14,
  firstTidalVolume: null,
  baselineHeartRate: 65,
  baselineRespiratoryRate: 14,
  baselineTidalVolume: null,
};

describe('hypoxiaTolerance', () => {
  it.each([
    [null, 12, 'Hypoxia tolerance unknown (no data)'],
    [90, 12, 'Hypoxia tolerance high'],
    [82, 12, 'Hypoxia tolerance normal'],
    [77, 10, 'Hypoxia tolerance moderately reduced'],
    [77, 12, 'Hypoxia tolerance reduced'],
    [77, 15, 'Hypoxia tolerance sharply reduced'],
    [70, 10, 'Hypoxia tolerance sharply reduced'],
  ])('SpO₂ %s at O₂ %s%%', (spo2, o2, expected) => {
    expect(hypoxiaTolerance(spo2, o2)).toBe(expected);
  });
});

describe('bodyReaction', () => {
  it('compares with the baseline', () => {
    expect(bodyReaction({ ...base, finalHeartRate: 100 })).toBe('hemodynamic reaction elevated');
  });

  it('falls back to the first reading when there is no baseline', () => {
    const noBaseline = { ...base, baselineHeartRate: null, baselineRespiratoryRate: null };
    expect(bodyReaction({ ...noBaseline, finalRespiratoryRate: 20 })).toBe(
      'respiratory reaction elevated',
    );
    expect(bodyReaction({ ...noBaseline, finalHeartRate: 95, finalRespiratoryRate: 20 })).toBe(
      'hemodynamic and respiratory reaction elevated',
    );
  });

  it('counts tidal volume as breathing', () => {
    expect(bodyReaction({ ...base, firstTidalVolume: 500, finalTidalVolume: 700 })).toBe(
      'respiratory reaction elevated',
    );
  });

  it('stays normal without any reference', () => {
    expect(
      bodyReaction({
        ...base,
        baselineHeartRate: null,
        firstHeartRate: null,
        baselineRespiratoryRate: null,
        firstRespiratoryRate: null,
      }),
    ).toBe('reaction normal');
  });
});

it('joins both parts', () => {
  expect(concludeSession(base)).toBe('Hypoxia tolerance high, reaction normal');
});
