import { BOOKING_STATUS_LABELS, BookingStatus, isMissed, type BookingDto } from '@hypoxy/contracts';
import { Badge } from '@/components/ui/badge';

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
