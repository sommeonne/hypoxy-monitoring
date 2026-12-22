import { CalendarAdd01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { BookingStatus, UserRole, type BookingDto } from '@hypoxy/contracts';
import { useState } from 'react';
import { Page, PageHeader, PageSection } from '@/components/common/page';
import { ErrorState, EmptyState, ListSkeleton } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { useNow } from '@/hooks/use-now';
import { splitBookings } from './booking-rules';
import { BookingsTable } from './bookings-table';
import { CancelBookingDialog } from './cancel-booking-dialog';
import { useBookingSettingsQuery, useBookingsQuery } from './queries';
import { useOpenPaymentPage } from './use-open-payment-page';

export function MyBookingsPage() {
  const bookings = useBookingsQuery();
  const settings = useBookingSettingsQuery();
  const now = useNow(true, 30_000);
  const [cancelling, setCancelling] = useState<BookingDto | null>(null);

  const payment = useOpenPaymentPage();

  const hasOpen = bookings.data && splitBookings(bookings.data, now).upcoming.length > 0;
  const bookLink = (
    <ButtonLink to="/me/bookings/new">
      <HugeiconsIcon icon={CalendarAdd01Icon} strokeWidth={2} data-icon="inline-start" />
      Book a session
    </ButtonLink>
  );

  const content = () => {
    if (bookings.isPending || settings.isPending) return <ListSkeleton rows={3} />;
    if (bookings.isError || settings.isError) {
      return (
        <ErrorState
          error={bookings.error ?? settings.error}
          title="Could not load your bookings"
          onRetry={() => {
            void bookings.refetch();
            void settings.refetch();
          }}
        />
      );
    }
    if (bookings.data.length === 0) {
      return (
        <EmptyState
          icon={CalendarAdd01Icon}
          title="No bookings yet"
          description="Choose a free time of your doctor. The session takes place at the clinic."
          action={bookLink}
        />
      );
    }
    const { upcoming, past } = splitBookings(bookings.data, now);
    const table = { timeZone: settings.data.timeZone, now, role: UserRole.Patient };
    return (
      <>
        <PageSection title="Upcoming">
          <BookingsTable
            {...table}
            label="Upcoming"
            bookings={upcoming}
            onCancel={setCancelling}
            extraActions={(booking) =>
              booking.status === BookingStatus.Held ? (
                <Button
                  size="sm"
                  data-testid="continue-payment"
                  disabled={payment.isPending || payment.isSuccess}
                  onClick={() => {
                    payment.mutate(booking);
                  }}
                >
                  Continue payment
                </Button>
              ) : null
            }
            emptyMessage="Nothing is booked."
          />
        </PageSection>
        {past.length > 0 ? (
          <PageSection title="Past">
            <BookingsTable
              {...table}
              label="Past"
              bookings={past}
              onCancel={setCancelling}
              emptyMessage=""
            />
          </PageSection>
        ) : null}
        <CancelBookingDialog
          booking={cancelling}
          timeZone={settings.data.timeZone}
          role={UserRole.Patient}
          onClose={() => {
            setCancelling(null);
          }}
        />
      </>
    );
  };

  return (
    <Page>
      <PageHeader
        title="My bookings"
        description={
          settings.data ? `Times are in the clinic’s time zone, ${settings.data.timeZone}.` : null
        }
        // A patient has one open booking at a time.
        actions={hasOpen === false ? bookLink : null}
      />
      {content()}
    </Page>
  );
}
