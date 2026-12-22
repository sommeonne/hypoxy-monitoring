import { Alert02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { SessionStatus, elapsedSeconds, formatVital, type SessionDto } from '@hypoxy/contracts';
import { Link, useNavigate } from 'react-router';
import { SessionStatusBadge } from '@/components/common/session-status-badge';
import { Card } from '@/components/ui/card';
import { DataTable, type ColumnDef } from '@/components/ui/data-table';
import { formatDateTime, formatDurationLong } from '@/lib/format';

function durationOf(session: SessionDto): number {
  return session.summary?.durationSeconds ?? elapsedSeconds(session.startedAt, session.endedAt);
}

/** The alert count of an ended session. A live session has no summary yet, so it shows a dash. */
function AlertCount({ count }: { count: number | undefined }) {
  if (count === undefined) return <span className="text-muted-foreground">—</span>;
  if (count === 0) return <span className="text-muted-foreground">0</span>;
  return (
    <span className="text-destructive inline-flex items-center gap-1 font-semibold">
      <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} className="size-3.5" />
      {count}
    </span>
  );
}

interface SessionsTableProps {
  sessions: readonly SessionDto[];
  /** Where a session opens. */
  hrefFor: (session: SessionDto) => string;
  emptyMessage?: string;
  showConclusion?: boolean;
}

export function SessionsTable({
  sessions,
  hrefFor,
  emptyMessage = 'No sessions yet.',
  showConclusion = true,
}: SessionsTableProps) {
  const navigate = useNavigate();

  const columns: ColumnDef<SessionDto>[] = [
    {
      id: 'date',
      header: 'Date',
      cell: (s) => (
        <span className="font-semibold whitespace-nowrap">{formatDateTime(s.startedAt)}</span>
      ),
    },
    { id: 'status', header: 'Status', cell: (s) => <SessionStatusBadge status={s.status} /> },
    {
      id: 'duration',
      header: 'Length',
      cell: (s) => <span className="whitespace-nowrap">{formatDurationLong(durationOf(s))}</span>,
    },
    {
      id: 'o2',
      header: 'O₂',
      cell: (s) => formatVital('o2Percentage', s.o2Percentage),
      hideBelow: 'lg',
    },
    {
      id: 'spo2',
      header: 'SpO₂ avg / min',
      cell: (s) =>
        s.summary ? (
          <span className="tabular-nums">
            {formatVital('spo2', s.summary.spo2.avg)} / {formatVital('spo2', s.summary.spo2.min)}
          </span>
        ) : (
          '—'
        ),
    },
    {
      id: 'alerts',
      header: 'Alerts',
      cell: (s) => <AlertCount count={s.summary?.alertCount} />,
      hideBelow: 'sm',
    },
    ...(showConclusion
      ? [
          {
            id: 'conclusion',
            header: 'Conclusion',
            cell: (s: SessionDto) => (
              <span className="line-clamp-2 max-w-xs">{s.conclusion ?? '—'}</span>
            ),
            hideBelow: 'lg' as const,
          },
        ]
      : []),
  ];

  return (
    <DataTable
      aria-label="Sessions"
      columns={columns}
      data={sessions}
      keyExtractor={(s) => s.id}
      emptyMessage={emptyMessage}
      onRowClick={(s) => {
        void navigate(hrefFor(s));
      }}
      rowClassName={(s) =>
        s.status === SessionStatus.Active ? 'bg-success-container/30' : undefined
      }
      mobileCard={(s) => (
        <Link to={hrefFor(s)}>
          <Card size="sm" className="hover:ring-primary/50 gap-2 px-3 transition">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">{formatDateTime(s.startedAt)}</span>
              <SessionStatusBadge status={s.status} />
            </div>
            <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
              <span>{formatDurationLong(durationOf(s))}</span>
              <span>O₂ {formatVital('o2Percentage', s.o2Percentage)}</span>
              {s.summary ? <span>SpO₂ avg {formatVital('spo2', s.summary.spo2.avg)}</span> : null}
              <AlertCount count={s.summary?.alertCount} />
            </div>
            {s.conclusion ? <p className="text-xs">{s.conclusion}</p> : null}
          </Card>
        </Link>
      )}
    />
  );
}
