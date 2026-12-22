import { PlayIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { UserRole, type BookingDto } from '@hypoxy/contracts';
import { useState } from 'react';
import { Page, PageHeader, PageSection } from '@/components/common/page';
import { ErrorState, ListSkeleton } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { ActiveSessionBanner } from '@/features/sessions/active-session-banner';
import { useActiveSessionQuery } from '@/features/sessions/queries';
import { StartSessionDialog } from '@/features/sessions/start-session-dialog';
import { useNow } from '@/hooks/use-now';
import { BlockedDaysCard } from './blocked-days-card';
import { pickBookingToStart, splitBookings } from './booking-rules';
import { BookingsTable } from './bookings-table';
import { CancelBookingDialog } from './cancel-booking-dialog';
import { useBookingSettingsQuery, useBookingsQuery, useScheduleQuery } from './queries';
import { usePatientLookup } from './use-patient-lookup';
import { WorkingHoursForm } from './working-hours-form';

/** The doctor's bookings, working hours and blocked days. */
export function SchedulePage() {
  const settings = useBookingSettingsQuery();
  const schedule = useScheduleQuery();

  return (
    <Page>
      <PageHeader
        title="Schedule"
        description={
          settings.data ? `Times are in the clinic’s time zone, ${settings.data.timeZone}.` : null
        }
      />
      <ActiveSessionBanner />
      <PageSection title="Upcoming bookings">
        <UpcomingBookings />
      </PageSection>
      {schedule.isPending ? (
        <ListSkeleton rows={4} />
      ) : schedule.isError ? (
        <ErrorState
          error={schedule.error}
          title="Could not load your working hours"
          onRetry={() => void schedule.refetch()}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <WorkingHoursForm schedule={schedule.data} />
          <BlockedDaysCard schedule={schedule.data} />
        </div>
      )}
    </Page>
  );
}

function UpcomingBookings() {
  const settings = useBookingSettingsQuery();
  const bookings = useBookingsQuery();
  const patients = usePatientLookup(bookings);
  const active = useActiveSessionQuery();
  const now = useNow(true, 30_000);
  const [cancelling, setCancelling] = useState<BookingDto | null>(null);
  const [starting, setStarting] = useState<BookingDto | null>(null);

  if (settings.isPending || bookings.isPending) return <ListSkeleton rows={3} />;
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

  const { timeZone, demo } = settings.data;
  const canStart = (booking: BookingDto): boolean =>
    !active.data &&
    patients.byId.has(booking.patientId) &&
    pickBookingToStart([booking], { demo, now }).ready !== null;
  const startingPatient = starting ? patients.byId.get(starting.patientId) : undefined;

  return (
    <>
      {patients.isError ? (
        <ErrorState
          error={patients.error}
          title="Could not load the patient names"
          onRetry={patients.retry}
        />
      ) : null}
      <BookingsTable
        label="Upcoming bookings"
        bookings={splitBookings(bookings.data, now).upcoming}
        timeZone={timeZone}
        now={now}
        role={UserRole.Doctor}
        people={[
          {
            id: 'patient',
            header: 'Patient',
            name: patients.nameOf,
          },
        ]}
        onCancel={setCancelling}
        extraActions={(booking) =>
          canStart(booking) ? (
            <Button
              size="sm"
              onClick={() => {
                setStarting(booking);
              }}
            >
              <HugeiconsIcon icon={PlayIcon} strokeWidth={2} data-icon="inline-start" />
              Start session
            </Button>
          ) : null
        }
        emptyMessage="No upcoming bookings."
      />
      <CancelBookingDialog
        booking={cancelling}
        timeZone={timeZone}
        role={UserRole.Doctor}
        onClose={() => {
          setCancelling(null);
        }}
      />
      {starting && startingPatient ? (
        <StartSessionDialog
          patient={startingPatient}
          booking={starting}
          open
          onOpenChange={(open) => {
            if (!open) setStarting(null);
          }}
        />
      ) : null}
    </>
  );
}
