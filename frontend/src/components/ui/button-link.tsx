import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { buttonVariants } from './button-variants';

type ButtonLinkProps = ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>;

/** A router link that looks like a button, and stays a link for screen readers. */
function ButtonLink({ className, variant, size, ...props }: ButtonLinkProps) {
  return (
    <Link
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

type ButtonAnchorProps = ComponentProps<'a'> & VariantProps<typeof buttonVariants>;

/** An ordinary anchor (external, mailto, full-page navigation) that looks like a button. */
function ButtonAnchor({ className, variant, size, ...props }: ButtonAnchorProps) {
  return (
    <a data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}

export { ButtonAnchor, ButtonLink };
