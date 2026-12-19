import { InformationCircleIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Spinner } from './spinner';

/** The id of a field's hint or error text, for the control's `aria-describedby`. */
export const fieldMessageId = (controlId: string): string => `${controlId}-message`;

export interface FieldFrameProps {
  /** The id of the control inside, so that a click on the label focuses it. */
  controlId: string;
  /** Text set into the top border. */
  label?: string;
  /** Help text under the field. An error takes its place. */
  hint?: string;
  error?: string;
  /** Lights the frame while something that belongs to the field is open, such as a list. */
  active?: boolean;
  disabled?: boolean;
  /** A search icon at the start of the field; a spinner instead while `loading`. */
  search?: boolean;
  loading?: boolean;
  /** Content at the end of the field: a unit, a clear button. */
  end?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * The outlined frame around a text control, with its label in a gap of the top border.
 *
 * The frame is a `<fieldset>` and the label sits in its `<legend>`: the browser then cuts
 * the gap in the border line itself, on any background. Focus inside the frame thickens
 * and colours the border with CSS only (`:focus-within`); the negative margin keeps the
 * thicker border from moving the content or the layout around it.
 */
export function FieldFrame({
  controlId,
  label,
  hint,
  error,
  active = false,
  disabled = false,
  search = false,
  loading = false,
  end,
  className,
  children,
}: FieldFrameProps) {
  const invalid = Boolean(error);
  const message = error ?? hint;

  return (
    <div className={cn('flex flex-col gap-1', className)} data-slot="field-frame">
      <fieldset
        data-active={active || undefined}
        data-invalid={invalid || undefined}
        data-disabled={disabled || undefined}
        className={cn(
          'group/field border-border-light m-0 min-w-0 rounded-md border px-3 transition-colors',
          'hover:border-ring focus-within:border-ring focus-within:-m-px focus-within:border-2',
          'data-active:border-ring data-active:-m-px data-active:border-2',
          'data-invalid:border-destructive data-invalid:hover:border-destructive data-invalid:focus-within:border-destructive',
          'data-disabled:pointer-events-none data-disabled:opacity-60',
        )}
      >
        {label ? (
          <legend
            className={cn(
              'text-muted-foreground px-1 text-xs leading-tight transition-colors select-none',
              'group-hover/field:text-ring group-focus-within/field:text-ring group-data-active/field:text-ring',
              'group-data-invalid/field:text-destructive',
            )}
          >
            <label htmlFor={controlId}>{label}</label>
          </legend>
        ) : null}

        <div
          className={cn('flex w-full items-center gap-2', label ? '-mt-1.5 min-h-8' : 'min-h-10')}
        >
          {search ? (
            loading ? (
              <Spinner className="text-muted-foreground shrink-0" />
            ) : (
              <HugeiconsIcon
                icon={Search01Icon}
                strokeWidth={1.8}
                className="text-muted-foreground size-4 shrink-0"
              />
            )
          ) : null}
          <div className="flex min-w-0 flex-1 items-center">{children}</div>
          {end ? <div className="flex shrink-0 items-center gap-1">{end}</div> : null}
        </div>
      </fieldset>

      {message ? (
        <p
          id={fieldMessageId(controlId)}
          className={cn(
            'flex items-start gap-1 px-3 text-xs',
            invalid ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {invalid ? (
            <HugeiconsIcon
              icon={InformationCircleIcon}
              strokeWidth={1.8}
              className="size-3.5 shrink-0"
            />
          ) : null}
          {message}
        </p>
      ) : null}
    </div>
  );
}
