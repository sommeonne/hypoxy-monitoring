import { ArrowLeft01Icon, StopIcon, WifiDisconnected01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { SessionStatus, UserRole, formatVital, fullName, type SessionDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router';
import { sessionsApi } from '@/api/sessions';
import { VitalsChart } from '@/components/charts/vitals-chart';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Page, PageHeader } from '@/components/common/page';
import { SessionStatusBadge } from '@/components/common/session-status-badge';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequiredAuth } from '@/hooks/use-auth';
import { useDelayedFlag } from '@/hooks/use-delayed-flag';
import { getErrorMessage } from '@/lib/api-client';
import { formatDate, formatDateTime } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { usePatientQuery } from '@/features/patients/queries';
import { latestMeasurement } from './measurements';
import { useMeasurementsQuery, useSessionAlertsQuery, useSessionQuery } from './queries';
import { ReportActions } from './report-actions';
import { SessionAlerts } from './session-alerts';
import { SessionNotes } from './session-notes';
import { SessionSummaryCard } from './session-summary';
import { SessionTimer } from './session-timer';
import { useSessionStream } from './use-session-stream';
import { VitalTiles } from './vital-tiles';

function EndSessionButton({ session }: { session: SessionDto }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const end = useMutation({
    mutationFn: () => sessionsApi.end(session.id),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.session(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.activeSessions });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.patientSessions(updated.patientId),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.measurements(updated.id) });
      setOpen(false);
      toast.success('Session ended. The conclusion is ready.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <>
      <Button
        variant="destructive"
        onClick={() => {
          setOpen(true);
        }}
      >
        <HugeiconsIcon icon={StopIcon} strokeWidth={2} data-icon="inline-start" />
        End session
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="End the session now?"
        description="The device stops sending readings to this session. The summary and the conclusion are made from the readings so far."
        confirmLabel="End session"
        destructive
        pending={end.isPending}
        onConfirm={() => {
          end.mutate();
        }}
      />
    </>
  );
}

/** A safe file name such as `taras-melnyk-2026-12-19-2334`, in the reader's time zone. */
function reportFileName(prefix: string, startedAt: string): string {
  const d = new Date(startedAt);
  const pad = (n: number): string => String(n).padStart(2, '0');
  const stamp = `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const slug = prefix
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
  return `${slug || 'session'}-${stamp}`;
}

export function SessionPage() {
  const { sessionId = '' } = useParams();
  const { user } = useRequiredAuth();
  const isDoctor = user.role === UserRole.Doctor;
  const session = useSessionQuery(sessionId);
  const live = session.data?.status === SessionStatus.Active;
  const measurements = useMeasurementsQuery(sessionId);
  const alerts = useSessionAlertsQuery(sessionId);
  const patient = usePatientQuery(isDoctor ? session.data?.patientId : undefined);
  const stream = useSessionStream(sessionId, live);
  // A first connect or a quick reconnect takes a moment: warn only when it lasts.
  const offline = useDelayedFlag(live && !stream.connected, 4000);

  const backHref = isDoctor
    ? session.data
      ? `/patients/${session.data.patientId}`
      : '/patients'
    : '/me/sessions';
  const back = (
    <Link
      to={backHref}
      className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-xs"
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-3.5" />
      {isDoctor ? (patient.data ? fullName(patient.data) : 'Patient') : 'My sessions'}
    </Link>
  );

  if (session.isPending) {
    return (
      <Page>
        <Skeleton className="h-12 w-80" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-[480px]" />
      </Page>
    );
  }
  if (session.isError) {
    return (
      <Page>
        <PageHeader title="Session" eyebrow={back} />
        <ErrorState
          error={session.error}
          title="Could not load the session"
          onRetry={() => void session.refetch()}
        />
      </Page>
    );
  }

  const data = session.data;
  const readings = measurements.data ?? [];
  const latest = latestMeasurement(readings);
  const first = readings[0] ?? null;
  const title = isDoctor
    ? patient.data
      ? fullName(patient.data)
      : 'Session'
    : `Session on ${formatDate(data.startedAt)}`;
  const reportName = reportFileName(
    isDoctor && patient.data ? fullName(patient.data) : 'hypoxy-session',
    data.startedAt,
  );

  return (
    <Page>
      <PageHeader
        eyebrow={back}
        title={title}
        documentTitle={live ? `Live · ${title}` : title}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <SessionStatusBadge status={data.status} />
            <span>Started {formatDateTime(data.startedAt)}</span>
            <span className="whitespace-nowrap">
              <span aria-hidden className="mr-2">
                ·
              </span>
              O₂ {formatVital('o2Percentage', data.o2Percentage)}
            </span>
          </span>
        }
        actions={
          live ? (
            isDoctor ? (
              <EndSessionButton session={data} />
            ) : null
          ) : data.status === SessionStatus.Completed ? (
            <ReportActions
              sessionId={data.id}
              fileName={reportName}
              patientEmail={patient.data?.email ?? null}
              canEmail={isDoctor}
            />
          ) : null
        }
      />

      {live && (offline || stream.joinError) ? (
        <Alert className="border-warning/50 bg-warning-container text-warning-container-foreground">
          <HugeiconsIcon icon={WifiDisconnected01Icon} strokeWidth={2} />
          <AlertTitle>{stream.joinError ? 'Not following live' : 'Reconnecting…'}</AlertTitle>
          <AlertDescription>
            {stream.joinError ??
              'The live connection dropped. Readings appear again as soon as it is back.'}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,14rem)_1fr]">
        <Card size="sm" className="justify-center px-4">
          <SessionTimer session={data} />
        </Card>
        <VitalTiles latest={latest} first={first} live={live} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Vital signs
            {live ? <span className="live-dot" aria-label="Live" /> : null}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2 sm:px-4">
          {measurements.isPending ? (
            <Skeleton className="h-[420px]" />
          ) : measurements.isError ? (
            <ErrorState
              error={measurements.error}
              title="Could not load readings"
              onRetry={() => void measurements.refetch()}
            />
          ) : readings.length === 0 ? (
            <EmptyState
              title={live ? 'Waiting for the first reading' : 'No readings'}
              description={
                live
                  ? 'Readings appear here as soon as the device sends them. Check that the sensor is on the patient.'
                  : 'The device sent no readings during this session.'
              }
            />
          ) : (
            <VitalsChart
              measurements={readings}
              startedAt={data.startedAt}
              plannedDurationSeconds={data.plannedDurationSeconds}
              live={live}
            />
          )}
        </CardContent>
      </Card>

      {data.status !== SessionStatus.Active && (data.conclusion || data.summary) ? (
        <div className="grid items-start gap-5 lg:grid-cols-3">
          {data.conclusion ? (
            <Card className="bg-primary-container/40 ring-primary/20">
              <CardHeader>
                <CardTitle>Conclusion</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-brand text-sm leading-6 font-semibold">{data.conclusion}</p>
                <p className="text-muted-foreground mt-2 text-[11px]">
                  Made from the last readings compared with {isDoctor ? 'the patient’s' : 'your'}{' '}
                  baseline, or with the first reading when there is no baseline.
                </p>
              </CardContent>
            </Card>
          ) : null}
          {data.summary ? (
            <div className={data.conclusion ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <SessionSummaryCard summary={data.summary} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SessionNotes session={data} editable={isDoctor} />
        </div>
        <SessionAlerts alerts={alerts.data} startedAt={data.startedAt} loading={alerts.isPending} />
      </div>
    </Page>
  );
}
