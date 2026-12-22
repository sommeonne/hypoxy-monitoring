import { cva } from 'class-variance-authority';

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent bg-clip-padding text-xs font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 active:bg-primary/80',
        tonal:
          'bg-primary-container text-primary-container-foreground hover:bg-primary-container/80 active:bg-primary-container/70',
        outline:
          'border-border bg-card text-foreground hover:border-primary hover:bg-state-primary-hover hover:text-primary active:bg-state-primary-pressed active:border-primary active:text-primary aria-expanded:border-primary aria-expanded:bg-state-primary-hover aria-expanded:text-primary',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
        ghost:
          'text-foreground hover:bg-state-primary-hover hover:text-primary active:bg-state-primary-pressed active:text-primary aria-expanded:bg-state-primary-hover aria-expanded:text-primary',
        destructive:
          'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 active:bg-destructive/80 focus-visible:border-destructive/40 focus-visible:ring-destructive/20',
        'destructive-outline':
          'border-destructive/40 bg-card text-destructive hover:border-destructive hover:bg-destructive/10 active:bg-destructive/15 active:border-destructive focus-visible:border-destructive/40 focus-visible:ring-destructive/20',
        'destructive-ghost':
          'text-destructive hover:bg-destructive/10 active:bg-destructive/15 focus-visible:border-destructive/40 focus-visible:ring-destructive/20',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default:
          'h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3',
        xs: "h-6 gap-1 rounded-sm px-2 text-[11px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-sm px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-10 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4',
        icon: 'size-10 p-0',
        'icon-xs': "size-6 rounded-sm p-0 [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-8 rounded-sm p-0',
        'icon-lg': 'size-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export { buttonVariants };
