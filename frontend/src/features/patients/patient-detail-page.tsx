import { ArrowLeft01Icon, Edit02Icon, PlayIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { SessionStatus, ageOn, fullName } from '@hypoxy/contracts';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Page, PageHeader, PageSection } from '@/components/common/page';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { TrendChart } from '@/components/charts/trend-chart';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { pickBookingToStart } from '@/features/bookings/booking-rules';
import { useBookingSettingsQuery, useBookingsQuery } from '@/features/bookings/queries';
import { ActiveSessionBanner } from '@/features/sessions/active-session-banner';
import { useActiveSessionQuery, usePatientSessionsQuery } from '@/features/sessions/queries';
import { SessionsTable } from '@/features/sessions/sessions-table';
import { StartSessionDialog } from '@/features/sessions/start-session-dialog';
import { useNow } from '@/hooks/use-now';
import { formatClinicDateTime } from '@/lib/clinic-time';
import { PatientFormDialog } from './patient-form-dialog';
import { PatientProfileCard } from './patient-profile-card';
import { BASELINE_STEP } from './patient-schema';
import { usePatientQuery } from './queries';

export function PatientDetailPage() {
  const { patientId = '' } = useParams();
  const patient = usePatientQuery(patientId);
  const sessions = usePatientSessionsQuery(patientId);
  const active = useActiveSessionQuery();
  const bookings = useBookingsQuery();
  const settings = useBookingSettingsQuery();
  const now = useNow(true, 30_000);
  const [editOpen, setEditOpen] = useState(false);
  const [editStep, setEditStep] = useState(0);
  const [startOpen, setStartOpen] = useState(false);

  const back = (
    <Link
      to="/patients"
      className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-xs"
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-3.5" />
      Patients
    </Link>
  );

  if (patient.isPending) {
    return (
      <Page>
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-96" />
          <Skeleton className="h-96 lg:col-span-2" />
        </div>
      </Page>
    );
  }
  if (patient.isError) {
    return (
      <Page>
        <PageHeader title="Patient" eyebrow={back} />
        <ErrorState
          error={patient.error}
          title="Could not load the patient"
          onRetry={() => void patient.refetch()}
        />
      </Page>
    );
  }

  const data = patient.data;
  const activeSession = active.data;
  const liveHere = activeSession?.patientId === data.id ? activeSession : null;
  const busyElsewhere = Boolean(activeSession) && !liveHere;
  const completed = (sessions.data ?? []).filter((s) => s.status === SessionStatus.Completed);

  const toStart = pickBookingToStart(
    (bookings.data ?? []).filter((booking) => booking.patientId === data.id),
    { demo: settings.data?.demo ?? false, now },
  );
  const bookingHint =
    liveHere || toStart.ready || !bookings.data || !settings.data
      ? null
      : toStart.next
        ? `Next booking: ${formatClinicDateTime(toStart.next.startsAt, settings.data.timeZone)}. You can start the session 15 minutes before.`
        : 'No upcoming booking. The patient books a time in their cabinet before a session can start.';

  const startButton = liveHere ? (
    <ButtonLink to={`/sessions/${liveHere.id}`}>
      <span className="live-dot bg-primary-foreground! before:bg-primary-foreground!" aria-hidden />
      Open live session
    </ButtonLink>
  ) : busyElsewhere ? (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} />}>
        <Button disabled>
          <HugeiconsIcon icon={PlayIcon} strokeWidth={2} data-icon="inline-start" />
          Start session
        </Button>
      </TooltipTrigger>
      <TooltipContent>End your live session first</TooltipContent>
    </Tooltip>
  ) : (
    <Button
      disabled={!toStart.ready}
      onClick={() => {
        setStartOpen(true);
      }}
    >
      <HugeiconsIcon icon={PlayIcon} strokeWidth={2} data-icon="inline-start" />
      Start session
    </Button>
  );

  return (
    <Page>
      <PageHeader
        eyebrow={back}
        title={fullName(data)}
        description={`Card ${data.cardNumber} · ${String(ageOn(data.dateOfBirth))} years · ${data.gender}${data.group ? ` · Group ${String(data.group.number)}` : ''}`}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setEditStep(0);
                setEditOpen(true);
              }}
            >
              <HugeiconsIcon icon={Edit02Icon} strokeWidth={2} data-icon="inline-start" />
              Edit
            </Button>
            {startButton}
          </>
        }
      />

      <ActiveSessionBanner hideForPatientId={data.id} />
      {bookingHint ? (
        <p className="bg-info-container text-info-container-foreground rounded-md px-3 py-2 text-xs">
          {bookingHint}
        </p>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <PatientProfileCard
          patient={data}
          onAddBaseline={() => {
            setEditStep(BASELINE_STEP);
            setEditOpen(true);
          }}
        />

        <div className="min-w-0 space-y-5 lg:col-span-2">
          {completed.length >= 2 ? (
            <Card>
              <CardHeader>
                <CardTitle>Progress</CardTitle>
                <CardDescription>
                  Oxygen saturation and heart rate across completed sessions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TrendChart sessions={completed} />
              </CardContent>
            </Card>
          ) : null}

          <PageSection title="Sessions">
            {sessions.isPending ? (
              <ListSkeleton rows={3} />
            ) : sessions.isError ? (
              <ErrorState
                error={sessions.error}
                title="Could not load sessions"
                onRetry={() => void sessions.refetch()}
              />
            ) : sessions.data.length === 0 ? (
              <EmptyState
                icon={PlayIcon}
                title="No sessions yet"
                description="Start the first session from a booking, when the patient is connected to the device."
              />
            ) : (
              <SessionsTable
                sessions={sessions.data}
                hrefFor={(s) => `/sessions/${s.id}`}
                showConclusion={false}
              />
            )}
          </PageSection>
        </div>
      </div>

      <PatientFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        patient={data}
        initialStep={editStep}
      />
      {toStart.ready ? (
        <StartSessionDialog
          patient={data}
          booking={toStart.ready}
          open={startOpen}
          onOpenChange={setStartOpen}
        />
      ) : null}
    </Page>
  );
}
