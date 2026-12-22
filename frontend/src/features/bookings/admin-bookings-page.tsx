import { UserRole, fullName, type BookingDto } from '@hypoxy/contracts';
import { useMemo, useState } from 'react';
import { Page, PageHeader, PageSection } from '@/components/common/page';
import { ErrorState, ListSkeleton } from '@/components/common/states';
import { useStaffQuery } from '@/features/admin/queries';
import { useNow } from '@/hooks/use-now';
import { splitBookings } from './booking-rules';
import { BookingsTable } from './bookings-table';
import { CancelBookingDialog } from './cancel-booking-dialog';
import { useBookingSettingsQuery, useBookingsQuery } from './queries';
import { usePatientLookup } from './use-patient-lookup';

export function AdminBookingsPage() {
  const settings = useBookingSettingsQuery();
  const bookings = useBookingsQuery();
  const patients = usePatientLookup(bookings);
  const staff = useStaffQuery();
  const now = useNow(true, 30_000);
  const [cancelling, setCancelling] = useState<BookingDto | null>(null);
  const staffNames = useMemo(
    () => new Map((staff.data ?? []).map((person) => [person.id, fullName(person)])),
    [staff.data],
  );

  const content = () => {
    if (settings.isPending || bookings.isPending) return <ListSkeleton />;
    if (settings.isError || bookings.isError) {
      return (
        <ErrorState
          error={settings.error ?? bookings.error}
          title="Could not load the bookings"
          onRetry={() => {
            void settings.refetch();
            void bookings.refetch();
          }}
        />
      );
    }
    const { timeZone } = settings.data;
    const { upcoming, past } = splitBookings(bookings.data, now);
    const table = {
      timeZone,
      now,
      role: UserRole.Admin,
      people: [
        {
          id: 'patient',
          header: 'Patient',
          // A deleted patient keeps their past bookings.
          name: patients.nameOf,
        },
        {
          id: 'doctor',
          header: 'Doctor',
          name: (booking: BookingDto) => staffNames.get(booking.doctorId) ?? '—',
        },
      ],
      onCancel: setCancelling,
    };
    return (
      <>
        {patients.isError ? (
          <ErrorState
            error={patients.error}
            title="Could not load the patient names"
            onRetry={patients.retry}
          />
        ) : null}
        <PageSection title="Upcoming">
          <BookingsTable
            {...table}
            label="Upcoming"
            bookings={upcoming}
            emptyMessage="No upcoming bookings."
          />
        </PageSection>
        <PageSection title="Past">
          <BookingsTable {...table} label="Past" bookings={past} emptyMessage="No past bookings." />
        </PageSection>
        <CancelBookingDialog
          booking={cancelling}
          timeZone={timeZone}
          role={UserRole.Admin}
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
        title="Bookings"
        description={
          settings.data
            ? `All bookings of the clinic. Times are in ${settings.data.timeZone}.`
            : 'All bookings of the clinic.'
        }
      />
      {content()}
    </Page>
  );
}
