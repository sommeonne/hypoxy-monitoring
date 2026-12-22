import { Alert02Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { AlertDto } from '@hypoxy/contracts';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';

interface AlertToastProps {
  alert: AlertDto;
  patientName: string;
  visible: boolean;
  onDismiss: () => void;
}

export function AlertToast({ alert, patientName, visible, onDismiss }: AlertToastProps) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'bg-card ring-destructive/40 pointer-events-auto flex w-[min(24rem,calc(100vw-2rem))] gap-3 rounded-md p-3 shadow-lg ring-1 transition-all',
        visible ? 'animate-in fade-in-0 slide-in-from-bottom-2' : 'animate-out fade-out-0',
      )}
    >
      <span className="bg-destructive-container text-destructive flex size-8 shrink-0 items-center justify-center rounded-full">
        <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-destructive text-xs font-semibold">Critical reading · {patientName}</p>
          <span className="text-muted-foreground text-[11px] tabular-nums">
            {formatTime(alert.createdAt)}
          </span>
        </div>
        <ul className="text-xs leading-5">
          {alert.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <ButtonLink
          size="xs"
          variant="destructive-outline"
          to={`/sessions/${alert.sessionId}`}
          onClick={onDismiss}
        >
          Open session
        </ButtonLink>
      </div>
      <Button size="icon-xs" variant="ghost" aria-label="Dismiss" onClick={onDismiss}>
        <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
      </Button>
    </div>
  );
}
