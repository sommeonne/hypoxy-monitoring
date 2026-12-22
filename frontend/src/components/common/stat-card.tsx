import { HugeiconsIcon } from '@hugeicons/react';
import type { ComponentProps, ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Icon = ComponentProps<typeof HugeiconsIcon>['icon'];

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: Icon;
  tone?: 'default' | 'critical' | 'success';
  className?: string;
}) {
  return (
    <Card
      size="sm"
      className={cn(
        'gap-1 px-3',
        tone === 'critical' && 'ring-destructive/50 bg-destructive-container/40',
        tone === 'success' && 'ring-success/40',
        className,
      )}
    >
      <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-semibold">
        {icon ? <HugeiconsIcon icon={icon} strokeWidth={2} className="size-3.5" /> : null}
        {label}
      </div>
      <div
        className={cn(
          'font-brand text-xl leading-7 font-semibold tabular-nums',
          tone === 'critical' && 'text-destructive',
        )}
      >
        {value}
      </div>
      {hint ? <div className="text-muted-foreground text-[11px]">{hint}</div> : null}
    </Card>
  );
}
