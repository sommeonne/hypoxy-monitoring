import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useDocumentTitle } from '@/hooks/use-document-title';

interface PageProps {
  children: ReactNode;
  className?: string;
}

export function Page({ children, className }: PageProps) {
  return (
    <div className={cn('mx-auto w-full max-w-7xl min-w-0 space-y-5', className)}>{children}</div>
  );
}

interface PageHeaderProps {
  title: ReactNode;
  /** Text for the browser tab. Defaults to `title` when it is a string. */
  documentTitle?: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Small content above the title, such as a back link. */
  eyebrow?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  documentTitle,
  description,
  actions,
  eyebrow,
  className,
}: PageHeaderProps) {
  useDocumentTitle(documentTitle ?? (typeof title === 'string' ? title : null));
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0 flex-1">
        {eyebrow ? <div className="mb-1">{eyebrow}</div> : null}
        <h1 className="font-brand text-xl leading-7 font-semibold tracking-normal">{title}</h1>
        {description ? (
          <div className="text-muted-foreground mt-1 text-sm leading-5">{description}</div>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function PageSection({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={typeof title === 'string' ? title : undefined}
      className={cn('min-w-0 space-y-3', className)}
    >
      {title || actions ? (
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            {title ? <h2 className="font-brand text-base font-semibold">{title}</h2> : null}
            {description ? <p className="text-muted-foreground text-xs">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}
