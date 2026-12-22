import {
  BOOKING_STATUS_LABELS,
  BookingStatus,
  isMissed,
  type BookingDto,
  type UserRole,
} from '@hypoxy/contracts';
import { Badge } from '@/components/ui/badge';
import { formatClinicTime } from '@/lib/clinic-time';
import { paymentNote } from './booking-rules';

const VARIANTS = {
  [BookingStatus.Held]: 'warning',
  [BookingStatus.Confirmed]: 'success',
  [BookingStatus.Used]: 'neutral',
  [BookingStatus.Cancelled]: 'neutral',
  [BookingStatus.Expired]: 'neutral',
} as const satisfies Record<BookingStatus, 'success' | 'neutral' | 'warning'>;

export function BookingStatusBadge({ booking, now }: { booking: BookingDto; now: number }) {
  if (isMissed(booking, now)) return <Badge variant="warning">Missed</Badge>;
  return <Badge variant={VARIANTS[booking.status]}>{BOOKING_STATUS_LABELS[booking.status]}</Badge>;
}

/** The status with what matters about the payment: until when to pay, or where the refund is. */
export function BookingStatusCell({
  booking,
  now,
  role,
  timeZone,
}: {
  booking: BookingDto;
  now: number;
  role: UserRole;
  timeZone: string;
}) {
  const note =
    booking.status === BookingStatus.Held && booking.holdExpiresAt
      ? `Pay until ${formatClinicTime(booking.holdExpiresAt, timeZone)}`
      : paymentNote(booking, role);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <BookingStatusBadge booking={booking} now={now} />
      {note ? (
        <span className="text-muted-foreground text-xs" data-testid="booking-payment-status">
          {note}
        </span>
      ) : null}
    </span>
  );
}
