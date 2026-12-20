import { hasBaselineVitals } from './patients';

describe('hasBaselineVitals', () => {
  it('is true only when all three resting vitals are on file', () => {
    const full = { baselineHeartRate: 64, baselineRespiratoryRate: 14, baselineTidalVolume: 520 };
    expect(hasBaselineVitals(full)).toBe(true);
    expect(hasBaselineVitals({ ...full, baselineTidalVolume: null })).toBe(false);
    expect(hasBaselineVitals({ ...full, baselineHeartRate: undefined })).toBe(false);
    // Zero is a value, not a missing one.
    expect(hasBaselineVitals({ ...full, baselineRespiratoryRate: 0 })).toBe(true);
  });
});
