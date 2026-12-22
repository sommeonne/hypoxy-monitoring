import { WEEKDAYS, type Weekday } from '@hypoxy/contracts';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, format);
  }
  return format;
}

/** The wall clock in `timeZone`, written as if it were UTC. */
function wallClock(at: Date, timeZone: string): number {
  const parts = new Map(
    formatter(timeZone)
      .formatToParts(at)
      .map((part) => [part.type, Number(part.value)]),
  );
  const read = (type: Intl.DateTimeFormatPartTypes): number => parts.get(type) ?? 0;
  return Date.UTC(
    read('year'),
    read('month') - 1,
    read('day'),
    read('hour'),
    read('minute'),
    read('second'),
  );
}

/** `YYYY-MM-DD` in `timeZone`. */
export function localDate(at: Date, timeZone: string): string {
  return new Date(wallClock(at, timeZone)).toISOString().slice(0, 10);
}

/**
 * The moment when the clocks in `timeZone` show `date` and `time`. A time that the clock
 * skips in spring moves forward by the skipped hour. A time that comes twice in autumn is
 * the first one.
 */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (at: number): number => {
    const whole = Math.floor(at / 1000) * 1000;
    return wallClock(new Date(whole), timeZone) - whole;
  };
  // The offsets one day before and after cover a clock change on this day.
  const before = offsetAt(wall - 24 * 60 * 60 * 1000);
  const after = offsetAt(wall + 24 * 60 * 60 * 1000);
  const match = [before, after].find((offset) => offsetAt(wall - offset) === offset);
  return new Date(wall - (match ?? before));
}

export function weekdayOf(date: string): Weekday {
  const sundayFirst = new Date(`${date}T00:00:00Z`).getUTCDay();
  return WEEKDAYS[(sundayFirst + 6) % 7] ?? 1;
}

/** `date` moved by whole calendar days. */
export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}
