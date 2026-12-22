import { describe, expect, it } from 'vitest';
import { formatClinicDateTime, formatClinicTime, formatDay, formatPrice } from './clinic-time';

const at = '2026-12-29T08:00:00.000Z';

describe('clinic time', () => {
  it('uses the zone of the clinic, not of the browser', () => {
    expect(formatClinicTime(at, 'Europe/Kyiv')).toBe('10:00');
    expect(formatClinicTime(at, 'America/New_York')).toBe('03:00');
    expect(formatClinicDateTime(at, 'Europe/Kyiv')).toBe('Tue 29 Dec, 10:00');
    expect(formatClinicDateTime('2026-12-29T22:30:00.000Z', 'Europe/Kyiv')).toBe(
      'Wed 30 Dec, 00:30',
    );
  });

  it('formats a calendar day without a zone', () => {
    expect(formatDay('2027-01-03')).toBe('Sun 3 Jan');
  });

  it('formats cents as euros', () => {
    expect(formatPrice(4000)).toBe('€40.00');
    expect(formatPrice(99_950)).toBe('€999.50');
  });
});
