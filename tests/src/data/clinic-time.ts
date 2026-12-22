/**
 * A moment as the app writes it, `Tue 29 Dec, 10:00`, in the clinic's time zone. Written here
 * again on purpose: a test must not check the app with the app's own code.
 */
export function clinicDateTime(iso: string, timeZone: string): string {
  return `${clinicDay(iso, timeZone)}, ${clinicTime(iso, timeZone)}`;
}

/** `Tue 29 Dec` */
export function clinicDay(iso: string, timeZone: string): string {
  const part = (options: Intl.DateTimeFormatOptions): string =>
    new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(new Date(iso));
  return `${part({ weekday: 'short' })} ${part({ day: 'numeric' })} ${part({ month: 'short' })}`;
}

/** `10:00` */
export function clinicTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, timeStyle: 'short' }).format(new Date(iso));
}
