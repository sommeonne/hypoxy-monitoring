import type { DaySlotsDto, SlotDto, Weekday } from '@hypoxy/contracts';
import { daySlots } from './slots';

const WEEK: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

function slotsFor(options: {
  now: string;
  from?: string;
  to?: string;
  slotMinutes?: number;
  weekdays?: readonly Weekday[];
  blockedDays?: string[];
  busy?: [string, string][];
}): DaySlotsDto[] {
  const { from = '09:00', to = '12:30', weekdays = WEEK, blockedDays = [], busy = [] } = options;
  return daySlots({
    now: new Date(options.now),
    timeZone: 'Europe/Kyiv',
    slotMinutes: options.slotMinutes ?? 60,
    schedule: { hours: weekdays.map((weekday) => ({ weekday, from, to })), blockedDays },
    busy: busy.map(([startsAt, endsAt]) => ({
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
    })),
  });
}

function on(days: DaySlotsDto[], date: string): SlotDto[] {
  const day = days.find((candidate) => candidate.date === date);
  if (!day) throw new Error(`No day ${date}`);
  return day.slots;
}

const available = (slots: SlotDto[]): string[] =>
  slots.filter((slot) => slot.available).map((slot) => slot.startsAt.slice(11, 16));

describe('daySlots', () => {
  const now = '2026-12-28T06:00:00Z';

  it('lists 15 clinic days from today', () => {
    const days = slotsFor({ now });
    expect(days).toHaveLength(15);
    expect(days[0]?.date).toBe('2026-12-28');
    expect(days.at(-1)?.date).toBe('2027-01-11');
  });

  it('cuts the hours into whole slots', () => {
    expect(on(slotsFor({ now }), '2026-12-29')).toEqual([
      {
        startsAt: '2026-12-29T07:00:00.000Z',
        endsAt: '2026-12-29T08:00:00.000Z',
        available: true,
        taken: false,
      },
      {
        startsAt: '2026-12-29T08:00:00.000Z',
        endsAt: '2026-12-29T09:00:00.000Z',
        available: true,
        taken: false,
      },
      {
        startsAt: '2026-12-29T09:00:00.000Z',
        endsAt: '2026-12-29T10:00:00.000Z',
        available: true,
        taken: false,
      },
    ]);
  });

  it('has no slots on a day off or a blocked day', () => {
    const days = slotsFor({ now, weekdays: [1, 2], blockedDays: ['2026-12-29'] });
    expect(on(days, '2026-12-28')).toHaveLength(3);
    expect(on(days, '2026-12-29')).toEqual([]);
    expect(on(days, '2026-12-30')).toEqual([]);
  });

  it.each([
    ['2027-03-28', 5],
    ['2027-10-31', 7],
  ])('fits the real length of the clock-change day %s', (date, count) => {
    const slots = on(
      slotsFor({ now: `${date.slice(0, 8)}27T10:00:00Z`, from: '00:00', to: '06:00' }),
      date,
    );
    expect(slots).toHaveLength(count);
    slots.slice(1).forEach((slot, index) => {
      expect(slot.startsAt).toBe(slots[index]?.endsAt);
    });
  });

  it('needs at least one hour before the slot', () => {
    const early = on(slotsFor({ now: '2026-12-29T07:00:00Z' }), '2026-12-29');
    expect(available(early)).toEqual(['08:00', '09:00']);
    const late = on(slotsFor({ now: '2026-12-29T07:01:00Z' }), '2026-12-29');
    expect(available(late)).toEqual(['09:00']);
  });

  it('opens at most 14 days ahead', () => {
    const days = slotsFor({ now: '2026-12-28T08:00:00Z' });
    expect(available(on(days, '2027-01-11'))).toEqual(['07:00', '08:00']);
  });

  it('marks a slot that overlaps a booking, also after the slot length changed', () => {
    const days = slotsFor({
      now,
      slotMinutes: 45,
      busy: [['2026-12-29T08:00:00Z', '2026-12-29T09:00:00Z']],
    });
    // 07:00–07:45, 07:45–08:30 (overlaps), 08:30–09:15 (overlaps), 09:15–10:00
    expect(available(on(days, '2026-12-29'))).toEqual(['07:00', '09:15']);
  });

  it('keeps a slot free when it only touches a booking', () => {
    const days = slotsFor({ now, busy: [['2026-12-29T08:00:00Z', '2026-12-29T09:00:00Z']] });
    expect(available(on(days, '2026-12-29'))).toEqual(['07:00', '09:00']);
  });
});
