import { localDate, weekdayOf, zonedToUtc } from './clinic-time';

const KYIV = 'Europe/Kyiv';

describe('clinic time', () => {
  it.each([
    ['winter', '2026-12-29', '09:00', '2026-12-29T07:00:00.000Z'],
    ['summer', '2027-07-01', '09:00', '2027-07-01T06:00:00.000Z'],
    ['midnight', '2026-12-29', '00:00', '2026-12-28T22:00:00.000Z'],
    ['a time that the clock skips', '2027-03-28', '03:30', '2027-03-28T01:30:00.000Z'],
    ['the hour after the clock goes forward', '2027-03-28', '04:00', '2027-03-28T01:00:00.000Z'],
    ['the day the clock goes back', '2027-10-31', '06:00', '2027-10-31T04:00:00.000Z'],
  ])('converts %s to UTC', (_name, date, time, expected) => {
    expect(zonedToUtc(date, time, KYIV).toISOString()).toBe(expected);
  });

  it('reads the clinic date, not the UTC date', () => {
    expect(localDate(new Date('2026-12-28T22:30:00Z'), KYIV)).toBe('2026-12-29');
    expect(localDate(new Date('2026-12-28T21:30:00Z'), KYIV)).toBe('2026-12-28');
  });

  it('numbers the week from Monday to Sunday', () => {
    expect(weekdayOf('2026-12-28')).toBe(1);
    expect(weekdayOf('2027-01-03')).toBe(7);
  });
});
