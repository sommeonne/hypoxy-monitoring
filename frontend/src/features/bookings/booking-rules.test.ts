import { BookingStatus, UserRole } from '@hypoxy/contracts';
import { describe, expect, it } from 'vitest';
import { makeBooking } from '@/test/fixtures';
import { canCancel, pickBookingToStart, splitBookings } from './booking-rules';

const start = Date.parse('2026-12-29T08:00:00.000Z');
const MINUTE = 60_000;

describe('canCancel', () => {
  it('lets the patient cancel until the start, the staff until the end', () => {
    const booking = makeBooking();
    expect(canCancel(booking, UserRole.Patient, start - 1)).toBe(true);
    expect(canCancel(booking, UserRole.Patient, start)).toBe(false);
    expect(canCancel(booking, UserRole.Doctor, start)).toBe(true);
    expect(canCancel(booking, UserRole.Admin, start + 60 * MINUTE)).toBe(false);
    expect(canCancel(makeBooking({ status: BookingStatus.Used }), UserRole.Admin, start)).toBe(
      false,
    );
  });
});

describe('pickBookingToStart', () => {
  const later = makeBooking({
    id: 'later',
    startsAt: '2026-12-30T08:00:00.000Z',
    endsAt: '2026-12-30T09:00:00.000Z',
  });
  const bookings = [later, makeBooking()];

  it('opens 15 minutes before the slot', () => {
    expect(pickBookingToStart(bookings, { demo: false, now: start - 16 * MINUTE })).toMatchObject({
      ready: null,
      next: { id: 'booking-1' },
    });
    expect(pickBookingToStart(bookings, { demo: false, now: start - 15 * MINUTE })).toMatchObject({
      ready: { id: 'booking-1' },
    });
  });

  it('takes the earliest booking on a demo server, at any time', () => {
    const picked = pickBookingToStart(bookings, { demo: true, now: start - 5000 * MINUTE });
    expect(picked.ready?.id).toBe('booking-1');
  });

  it('ignores missed, cancelled and used bookings', () => {
    const now = start + 61 * MINUTE;
    const cancelled = makeBooking({ ...later, status: BookingStatus.Cancelled });
    expect(pickBookingToStart([makeBooking(), cancelled], { demo: true, now })).toEqual({
      ready: null,
      next: null,
    });
  });
});

describe('splitBookings', () => {
  it('puts the soonest first in upcoming and the latest first in past', () => {
    const at = (day: number, id: string, status: BookingStatus = BookingStatus.Confirmed) =>
      makeBooking({
        id,
        status,
        startsAt: `2026-12-${String(day)}T08:00:00.000Z`,
        endsAt: `2026-12-${String(day)}T09:00:00.000Z`,
      });
    const { upcoming, past } = splitBookings(
      [at(31, 'd'), at(30, 'c'), at(20, 'a'), at(21, 'b'), at(30, 'gone', BookingStatus.Cancelled)],
      start,
    );
    expect(upcoming.map((b) => b.id)).toEqual(['c', 'd']);
    expect(past.map((b) => b.id)).toEqual(['gone', 'b', 'a']);
  });
});
