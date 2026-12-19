import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const badgeVariants = cva(
  'h-5 gap-1 rounded-sm border border-transparent px-2 py-0.5 text-[11px] font-semibold transition-colors has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:size-3! inline-flex items-center justify-center w-fit whitespace-nowrap shrink-0 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/30 focus-visible:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive overflow-hidden group/badge',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/90',
        secondary:
          'bg-primary-container text-primary-container-foreground [a]:hover:bg-primary-container/80',
        destructive:
          'bg-destructive-container [a]:hover:bg-destructive-container/80 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 text-destructive-container-foreground',
        success:
          'bg-success-container text-success-container-foreground [a]:hover:bg-success-container/80',
        warning:
          'bg-warning-container text-warning-container-foreground [a]:hover:bg-warning-container/80',
        info: 'bg-info-container text-info-container-foreground [a]:hover:bg-info-container/80',
        neutral:
          'bg-neutral-status-container text-neutral-status-container-foreground [a]:hover:bg-neutral-status-container/80',
        outline:
          'border-border text-foreground [a]:hover:bg-state-primary-hover [a]:hover:text-primary',
        ghost: 'text-muted-foreground hover:bg-state-primary-hover hover:text-primary',
        link: 'text-primary underline-offset-4 hover:underline',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Badge({
  className,
  variant = 'default',
  render,
  ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(
      {
        className: cn(badgeVariants({ className, variant })),
      },
      props,
    ),
    render,
    state: {
      slot: 'badge',
      variant,
    },
  });
}

export { Badge, badgeVariants };
