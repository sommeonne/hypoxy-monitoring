import { BookingStatus, UserRole, startWindow, type BookingDto } from '@hypoxy/contracts';

const time = (iso: string): number => new Date(iso).getTime();

const isOpen = (booking: BookingDto): boolean =>
  booking.status === BookingStatus.Confirmed || booking.status === BookingStatus.Held;

const byStart = (a: BookingDto, b: BookingDto): number => time(a.startsAt) - time(b.startsAt);

/** The server decides; this only hides a button that cannot work. */
export function canCancel(booking: BookingDto, role: UserRole, now: number): boolean {
  const deadline = role === UserRole.Patient ? booking.startsAt : booking.endsAt;
  return isOpen(booking) && now < time(deadline);
}

/** The booking a session can start from now, and otherwise the next one to wait for. */
export function pickBookingToStart(
  bookings: readonly BookingDto[],
  { demo, now }: { demo: boolean; now: number },
): { ready: BookingDto | null; next: BookingDto | null } {
  const [first] = bookings
    .filter((booking) => booking.status === BookingStatus.Confirmed && now < time(booking.endsAt))
    .sort(byStart);
  if (!first) return { ready: null, next: null };
  const { from } = startWindow(first, { demo });
  return from === null || now >= from.getTime()
    ? { ready: first, next: null }
    : { ready: null, next: first };
}

/** Upcoming: open and not ended, the soonest first. Past: the rest, the latest first. */
export function splitBookings(
  bookings: readonly BookingDto[],
  now: number,
): { upcoming: BookingDto[]; past: BookingDto[] } {
  const isUpcoming = (booking: BookingDto): boolean =>
    isOpen(booking) && now < time(booking.endsAt);
  return {
    upcoming: bookings.filter(isUpcoming).sort(byStart),
    past: bookings.filter((booking) => !isUpcoming(booking)).sort((a, b) => byStart(b, a)),
  };
}
