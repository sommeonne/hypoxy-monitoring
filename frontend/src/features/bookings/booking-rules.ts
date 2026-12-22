import {
  BookingStatus,
  CancelledBy,
  PAYMENT_STATUS_LABELS,
  PaymentStatus,
  UserRole,
  isRefundable,
  startWindow,
  type BookingDto,
} from '@hypoxy/contracts';

const time = (iso: string): number => new Date(iso).getTime();

const isOpen = (booking: BookingDto): boolean =>
  booking.status === BookingStatus.Confirmed || booking.status === BookingStatus.Held;

const byStart = (a: BookingDto, b: BookingDto): number => time(a.startsAt) - time(b.startsAt);

/** The server decides; this only hides a button that cannot work. */
export function canCancel(booking: BookingDto, role: UserRole, now: number): boolean {
  const deadline = role === UserRole.Patient ? booking.startsAt : booking.endsAt;
  return isOpen(booking) && now < time(deadline);
}

/** The booking is over, but the patient's money is not back yet. */
function isRefundOnItsWay({ status, paymentStatus, refundDue }: BookingDto): boolean {
  const isOver = status === BookingStatus.Expired || status === BookingStatus.Cancelled;
  switch (paymentStatus) {
    case PaymentStatus.RefundPending:
    case PaymentStatus.RefundFailed:
      return true;
    case PaymentStatus.Paid:
      // Paid after the hold ended, or cancelled a moment ago.
      return isOver && (refundDue || status === BookingStatus.Expired);
    default:
      return false;
  }
}

/** What to say about the money, next to the booking status. Null when there is nothing to add. */
export function paymentNote(booking: BookingDto, role: UserRole): string | null {
  if (booking.paymentStatus === null) return null;
  // The booking status says it already.
  if (booking.status === BookingStatus.Held) return null;
  if (role === UserRole.Admin) return PAYMENT_STATUS_LABELS[booking.paymentStatus];
  // A patient cannot act on a failed refund: the clinic tries again.
  if (isRefundOnItsWay(booking)) return PAYMENT_STATUS_LABELS.refund_pending;
  return booking.paymentStatus === PaymentStatus.Refunded ? PAYMENT_STATUS_LABELS.refunded : null;
}

const CANCELLED_BY = {
  [UserRole.Patient]: CancelledBy.Patient,
  [UserRole.Doctor]: CancelledBy.Doctor,
  [UserRole.Admin]: CancelledBy.Admin,
} as const;

/** Whether a cancellation now returns the money. Null when nothing was paid. */
export function refundOnCancel(booking: BookingDto, role: UserRole, now: number): boolean | null {
  if (booking.paymentStatus !== PaymentStatus.Paid) return null;
  return isRefundable(booking.startsAt, CANCELLED_BY[role], now);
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
