import {
  Alert02Icon,
  Calendar03Icon,
  ChartLineData01Icon,
  Clock01Icon,
  FavouriteIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { SessionStatus, elapsedSeconds, formatVital } from '@hypoxy/contracts';
import { TrendChart } from '@/components/charts/trend-chart';
import { Page, PageHeader, PageSection } from '@/components/common/page';
import { StatCard } from '@/components/common/stat-card';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { ButtonLink } from '@/components/ui/button-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useNow } from '@/hooks/use-now';
import { formatDate, formatDuration, formatDurationLong } from '@/lib/format';
import { NextBookingCard } from '@/features/bookings/next-booking-card';
import { SessionsTable } from '@/features/sessions/sessions-table';
import { DoctorCard } from './doctor-card';
import { UnlinkedAccount } from './unlinked-account';
import { useMyCare } from './use-my-patient';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function OverviewPage() {
  const { user, patientId, sessions, doctor } = useMyCare();
  const list = sessions.data ?? [];
  const live = list.find((session) => session.status === SessionStatus.Active) ?? null;
  const now = useNow(Boolean(live));
  const completed = list.filter((session) => session.status === SessionStatus.Completed);
  const last = completed[0] ?? null;
  const totalSeconds = completed.reduce(
    (sum, session) => sum + (session.summary?.durationSeconds ?? 0),
    0,
  );
  const totalAlerts = completed.reduce(
    (sum, session) => sum + (session.summary?.alertCount ?? 0),
    0,
  );

  return (
    <Page>
      <PageHeader
        title={`${greeting(new Date().getHours())}, ${user.firstName || 'there'}`}
        documentTitle="Overview"
        description="Your hypoxytherapy sessions, results and doctor in one place."
      />

      {!patientId ? (
        <UnlinkedAccount />
      ) : (
        <>
          {live ? (
            <Card className="bg-success-container/60 ring-success/30">
              <CardContent className="flex flex-wrap items-center gap-3">
                <span className="live-dot" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Your session is running</p>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    {formatDuration(elapsedSeconds(live.startedAt, null, now))} so far. Watch your
                    readings live.
                  </p>
                </div>
                <ButtonLink to={`/me/sessions/${live.id}`}>Watch live</ButtonLink>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              icon={Calendar03Icon}
              label="Sessions done"
              value={sessions.isPending ? '…' : completed.length}
            />
            <StatCard
              icon={Clock01Icon}
              label="Time in sessions"
              value={sessions.isPending ? '…' : formatDurationLong(totalSeconds)}
            />
            <StatCard
              icon={FavouriteIcon}
              label="Last average SpO₂"
              value={last?.summary ? formatVital('spo2', last.summary.spo2.avg) : '—'}
              hint={last ? formatDate(last.startedAt) : 'No sessions yet'}
            />
            <StatCard
              icon={Alert02Icon}
              label="Critical alerts"
              value={sessions.isPending ? '…' : totalAlerts}
              hint="In all sessions"
            />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-3">
            <div className="min-w-0 space-y-5 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Your progress</CardTitle>
                  <CardDescription>
                    Higher oxygen saturation at the same O₂ level means your body adapts to hypoxia.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {sessions.isPending ? (
                    <Skeleton className="h-64" />
                  ) : completed.length >= 2 ? (
                    <TrendChart sessions={completed} />
                  ) : (
                    <EmptyState
                      icon={ChartLineData01Icon}
                      title="Your progress shows after two sessions"
                      description="Each finished session adds a point to this chart."
                    />
                  )}
                </CardContent>
              </Card>

              <PageSection
                title="Recent sessions"
                actions={
                  list.length > 3 ? (
                    <ButtonLink variant="link" size="sm" to="/me/sessions">
                      All sessions
                    </ButtonLink>
                  ) : null
                }
              >
                {sessions.isPending ? (
                  <ListSkeleton rows={3} />
                ) : sessions.isError ? (
                  <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
                ) : (
                  <SessionsTable
                    sessions={list.slice(0, 3)}
                    hrefFor={(s) => `/me/sessions/${s.id}`}
                    emptyMessage="No sessions yet. Your doctor starts them at the clinic."
                  />
                )}
              </PageSection>
            </div>

            <div className="space-y-5">
              <NextBookingCard />
              <DoctorCard
                doctor={doctor.data}
                loading={doctor.isPending && doctor.fetchStatus !== 'idle'}
                error={doctor.isError}
              />
              <Card size="sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={FavouriteIcon}
                      strokeWidth={2}
                      className="text-primary size-4"
                    />
                    How to read your results
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-muted-foreground space-y-2 text-xs leading-5">
                  <p>
                    <span className="text-foreground font-semibold">SpO₂</span> is the oxygen in
                    your blood. It goes down during a session on purpose and recovers after it.
                  </p>
                  <p>
                    A <span className="text-destructive font-semibold">critical alert</span> means a
                    reading went past a safe limit. Your doctor sees it at once on the monitor.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
