import { Alert02Icon, InboxIcon, RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/api-client';
import { cn } from '@/lib/utils';

type Icon = ComponentProps<typeof HugeiconsIcon>['icon'];

export function EmptyState({
  icon = InboxIcon,
  title,
  description,
  action,
  className,
}: {
  icon?: Icon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'border-border-light flex flex-col items-center justify-center gap-3 rounded-md border border-dashed px-6 py-10 text-center',
        className,
      )}
    >
      <span className="bg-primary-container text-primary-container-foreground flex size-10 items-center justify-center rounded-full">
        <HugeiconsIcon icon={icon} strokeWidth={1.8} className="size-5" />
      </span>
      <div className="space-y-1">
        <p className="font-brand text-sm font-semibold">{title}</p>
        {description ? (
          <p className="text-muted-foreground mx-auto max-w-sm text-xs">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  error,
  title = 'Could not load this',
  onRetry,
  className,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'border-destructive/30 bg-destructive-container/40 flex flex-col items-center gap-3 rounded-md border px-6 py-8 text-center',
        className,
      )}
    >
      <HugeiconsIcon icon={Alert02Icon} strokeWidth={1.8} className="text-destructive size-6" />
      <div className="space-y-1">
        <p className="font-brand text-sm font-semibold">{title}</p>
        <p className="text-muted-foreground text-xs">{getErrorMessage(error)}</p>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <HugeiconsIcon icon={RefreshIcon} strokeWidth={2} data-icon="inline-start" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function ListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('space-y-2', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-14 w-full" />
      ))}
    </div>
  );
}
