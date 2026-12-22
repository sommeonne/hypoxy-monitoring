import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-8 shrink-0', className)}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path
        d="M6 17h4l2.5-6 4 12 2.5-9 2 3H26"
        fill="none"
        className="stroke-primary-foreground"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <BrandMark />
      <span className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
        <span className="font-brand block truncate text-sm font-bold">Hypoxy Monitor</span>
        <span className="text-muted-foreground block truncate text-[11px]">Hypoxytherapy care</span>
      </span>
    </span>
  );
}
