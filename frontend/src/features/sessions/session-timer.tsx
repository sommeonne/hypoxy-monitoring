import { SessionStatus, elapsedSeconds, type SessionDto } from '@hypoxy/contracts';
import { useNow } from '@/hooks/use-now';
import { formatDuration } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Elapsed time, and the time left when the session has a planned length. */
export function SessionTimer({ session, className }: { session: SessionDto; className?: string }) {
  const live = session.status === SessionStatus.Active;
  const now = useNow(live);
  const elapsed = elapsedSeconds(session.startedAt, session.endedAt, now);
  const planned = session.plannedDurationSeconds;
  const remaining = planned ? planned - elapsed : null;
  const progress = planned ? Math.min(100, (elapsed / planned) * 100) : null;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-[11px] font-semibold">
            {live ? 'Elapsed' : 'Length'}
          </p>
          <p
            className="font-brand text-3xl leading-9 font-bold tabular-nums"
            role="timer"
            aria-live="off"
          >
            {formatDuration(elapsed)}
          </p>
        </div>
        {live && remaining !== null ? (
          <div className="text-right">
            <p className="text-muted-foreground text-[11px] font-semibold">
              {remaining > 0 ? 'Left' : 'Ending'}
            </p>
            <p className="font-brand text-lg font-semibold tabular-nums">
              {formatDuration(Math.max(0, remaining))}
            </p>
          </div>
        ) : null}
      </div>
      {progress !== null ? (
        <div
          className="bg-muted h-1.5 overflow-hidden rounded-full"
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div
            className="bg-primary h-full rounded-full transition-[width] duration-1000 ease-linear"
            style={{ width: `${String(progress)}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
