import { SESSION_STATUS_LABELS, SessionStatus } from '@hypoxy/contracts';
import { Badge } from '@/components/ui/badge';

const VARIANTS = {
  [SessionStatus.Active]: 'success',
  [SessionStatus.Completed]: 'neutral',
  [SessionStatus.Cancelled]: 'warning',
} as const satisfies Record<SessionStatus, 'success' | 'neutral' | 'warning'>;

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  return (
    <Badge variant={VARIANTS[status]}>
      {status === SessionStatus.Active ? <span className="live-dot size-1.5!" aria-hidden /> : null}
      {SESSION_STATUS_LABELS[status]}
    </Badge>
  );
}
