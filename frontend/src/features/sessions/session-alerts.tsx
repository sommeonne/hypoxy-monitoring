import { Alert02Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { AlertDto } from '@hypoxy/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDuration, formatTime } from '@/lib/format';

export function SessionAlerts({
  alerts,
  startedAt,
  loading,
}: {
  alerts: readonly AlertDto[] | undefined;
  startedAt: string;
  loading: boolean;
}) {
  const sorted = [...(alerts ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const start = new Date(startedAt).getTime();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Critical alerts
          {sorted.length ? (
            <span className="bg-destructive text-destructive-foreground rounded-sm px-1.5 text-[11px]">
              {sorted.length}
            </span>
          ) : null}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-16" />
        ) : sorted.length === 0 ? (
          <p className="text-muted-foreground flex items-center gap-2 text-xs">
            <HugeiconsIcon
              icon={CheckmarkCircle02Icon}
              strokeWidth={2}
              className="text-success size-4"
            />
            No critical readings.
          </p>
        ) : (
          <ol
            className="max-h-80 space-y-3 overflow-y-auto pr-1"
            aria-live="polite"
            aria-label="Critical alerts"
          >
            {sorted.map((alert) => (
              <li key={alert.id} className="flex gap-2">
                <HugeiconsIcon
                  icon={Alert02Icon}
                  strokeWidth={2}
                  className="text-destructive mt-0.5 size-4 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-muted-foreground text-[11px] tabular-nums">
                    {formatTime(alert.createdAt)} · minute{' '}
                    {formatDuration(
                      Math.max(0, (new Date(alert.createdAt).getTime() - start) / 1000),
                    )}
                  </p>
                  <ul className="text-xs leading-5">
                    {alert.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
