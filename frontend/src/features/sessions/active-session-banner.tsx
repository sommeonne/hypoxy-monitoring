import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { elapsedSeconds, fullName } from '@hypoxy/contracts';
import { ButtonLink } from '@/components/ui/button-link';
import { useNow } from '@/hooks/use-now';
import { formatDuration } from '@/lib/format';
import { usePatientQuery } from '@/features/patients/queries';
import { useActiveSessionQuery } from './queries';

/** Shown on doctor pages while a session runs, so the doctor can always get back to it. */
export function ActiveSessionBanner({ hideForPatientId }: { hideForPatientId?: string }) {
  const { data: session } = useActiveSessionQuery();
  const { data: patient } = usePatientQuery(session?.patientId);
  const now = useNow(Boolean(session));
  if (!session || session.patientId === hideForPatientId) return null;

  return (
    <div className="bg-success-container/70 text-success-container-foreground ring-success/30 flex flex-wrap items-center gap-3 rounded-md px-4 py-3 ring-1">
      <span className="live-dot" aria-hidden />
      <p className="min-w-0 flex-1 text-xs">
        <span className="font-semibold">Live session</span>
        {patient ? ` with ${fullName(patient)}` : ''} ·{' '}
        <span className="tabular-nums">
          {formatDuration(elapsedSeconds(session.startedAt, null, now))}
        </span>
      </p>
      <ButtonLink size="sm" to={`/sessions/${session.id}`}>
        Open session
        <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} data-icon="inline-end" />
      </ButtonLink>
    </div>
  );
}
