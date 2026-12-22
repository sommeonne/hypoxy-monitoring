import { BookingStatus, CancelledBy, isMissed, isRefundable, startWindow } from './booking';

const startsAt = '2026-12-29T07:00:00.000Z';
const endsAt = '2026-12-29T08:00:00.000Z';
const start = Date.parse(startsAt);
const HOUR = 60 * 60 * 1000;

describe('isRefundable', () => {
  it('refunds a patient until exactly 24 hours before the slot', () => {
    expect(isRefundable(startsAt, CancelledBy.Patient, start - 24 * HOUR)).toBe(true);
    expect(isRefundable(startsAt, CancelledBy.Patient, start - 24 * HOUR + 1)).toBe(false);
  });

  it.each([CancelledBy.Doctor, CancelledBy.Admin])('always refunds when the %s cancels', (by) => {
    expect(isRefundable(startsAt, by, start + 1)).toBe(true);
  });
});

describe('isMissed', () => {
  const booking = { status: BookingStatus.Confirmed, endsAt };

  it('is a confirmed booking whose slot has passed', () => {
    expect(isMissed(booking, Date.parse(endsAt) - 1)).toBe(false);
    expect(isMissed(booking, Date.parse(endsAt))).toBe(true);
  });

  it.each([BookingStatus.Held, BookingStatus.Used, BookingStatus.Cancelled, BookingStatus.Expired])(
    'is never a %s booking',
    (status) => {
      expect(isMissed({ status, endsAt }, Date.parse(endsAt) + HOUR)).toBe(false);
    },
  );
});

describe('startWindow', () => {
  it('opens 15 minutes before the slot and closes at its end', () => {
    expect(startWindow({ startsAt, endsAt }, { demo: false })).toEqual({
      from: new Date('2026-12-29T06:45:00.000Z'),
      until: new Date(endsAt),
    });
  });

  it('has no opening time in demo mode, and still closes', () => {
    expect(startWindow({ startsAt, endsAt }, { demo: true })).toEqual({
      from: null,
      until: new Date(endsAt),
    });
  });
});
