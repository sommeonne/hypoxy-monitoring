import { CalendarAdd01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ButtonLink } from '@/components/ui/button-link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useNow } from '@/hooks/use-now';
import { formatClinicDateTime } from '@/lib/clinic-time';
import { splitBookings } from './booking-rules';
import { useBookingSettingsQuery, useBookingsQuery } from './queries';

/** The patient's next visit, or a way to book one. */
export function NextBookingCard() {
  const bookings = useBookingsQuery();
  const settings = useBookingSettingsQuery();
  const now = useNow(true, 30_000);
  const next = bookings.data ? splitBookings(bookings.data, now).upcoming[0] : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Next session</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {bookings.isPending || settings.isPending ? (
          <Skeleton className="h-14" />
        ) : bookings.isError || settings.isError ? (
          <p className="text-muted-foreground text-xs">
            Your bookings are not available right now.
          </p>
        ) : next ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-brand text-sm font-semibold">
              {formatClinicDateTime(next.startsAt, settings.data.timeZone)}
            </p>
            <ButtonLink variant="outline" size="sm" to="/me/bookings">
              My bookings
            </ButtonLink>
          </div>
        ) : (
          <>
            <p className="text-muted-foreground text-xs">Nothing is booked.</p>
            <ButtonLink size="sm" to="/me/bookings/new">
              <HugeiconsIcon icon={CalendarAdd01Icon} strokeWidth={2} data-icon="inline-start" />
              Book a session
            </ButtonLink>
          </>
        )}
      </CardContent>
    </Card>
  );
}
