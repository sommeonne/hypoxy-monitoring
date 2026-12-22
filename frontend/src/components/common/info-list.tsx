import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface InfoItem {
  label: string;
  value: ReactNode;
}

/** Label and value pairs, two columns on wider screens. */
export function InfoList({ items, className }: { items: readonly InfoItem[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2', className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-muted-foreground text-[11px] font-semibold">{item.label}</dt>
          <dd className="mt-0.5 text-xs break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
