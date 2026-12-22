import {
  BOOKING_HORIZON_DAYS,
  BOOKING_LEAD_MS,
  type DaySlotsDto,
  type ScheduleDto,
  type SlotDto,
} from '@hypoxy/contracts';
import { addDays, localDate, weekdayOf, zonedToUtc } from './clinic-time';

export interface TimeRange {
  startsAt: Date;
  endsAt: Date;
}

export interface SlotInput {
  now: Date;
  timeZone: string;
  slotMinutes: number;
  schedule: ScheduleDto;
  /** Times that bookings already take. */
  busy: readonly TimeRange[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The slots of the next days. Only the ends of the working hours are clinic times. The slots
 * between them count real minutes, so a day when the clock changes has no double slots.
 */
export function daySlots({ now, timeZone, slotMinutes, schedule, busy }: SlotInput): DaySlotsDto[] {
  const today = localDate(now, timeZone);
  const earliest = now.getTime() + BOOKING_LEAD_MS;
  const latest = now.getTime() + BOOKING_HORIZON_DAYS * DAY_MS;
  const length = slotMinutes * 60 * 1000;

  return Array.from({ length: BOOKING_HORIZON_DAYS + 1 }, (_, index) => {
    const date = addDays(today, index);
    const hours = schedule.hours.find((entry) => entry.weekday === weekdayOf(date));
    if (!hours || schedule.blockedDays.includes(date)) return { date, slots: [] };

    const slots: SlotDto[] = [];
    const close = zonedToUtc(date, hours.to, timeZone).getTime();
    let start = zonedToUtc(date, hours.from, timeZone).getTime();
    for (; start + length <= close; start += length) {
      const end = start + length;
      const taken = busy.some(
        (range) => range.startsAt.getTime() < end && range.endsAt.getTime() > start,
      );
      slots.push({
        startsAt: new Date(start).toISOString(),
        endsAt: new Date(end).toISOString(),
        available: !taken && start >= earliest && start <= latest,
        taken,
      });
    }
    return { date, slots };
  });
}
