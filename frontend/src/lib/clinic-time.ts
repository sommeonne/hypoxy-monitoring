/**
 * Booking times are clinic times: a patient who looks from another time zone must still read
 * the hour to be at the clinic.
 */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatParts(at: string | Date, timeZone: string): Record<string, string> {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, format);
  }
  return Object.fromEntries(
    format.formatToParts(new Date(at)).map((part) => [part.type, part.value]),
  );
}

/** `10:00` */
export function formatClinicTime(at: string | Date, timeZone: string): string {
  const { hour = '', minute = '' } = formatParts(at, timeZone);
  return `${hour}:${minute}`;
}

/** `Tue 29 Dec, 10:00` */
export function formatClinicDateTime(at: string | Date, timeZone: string): string {
  const { weekday = '', day = '', month = '' } = formatParts(at, timeZone);
  return `${weekday} ${day} ${month}, ${formatClinicTime(at, timeZone)}`;
}

/** `Tue 29 Dec` for a `YYYY-MM-DD` day. */
export function formatDay(date: string): string {
  const { weekday = '', day = '', month = '' } = formatParts(`${date}T00:00:00Z`, 'UTC');
  return `${weekday} ${day} ${month}`;
}

/** `€40.00` */
export function formatPrice(cents: number): string {
  return `€${(cents / 100).toFixed(2)}`;
}
