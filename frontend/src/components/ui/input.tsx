import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useId, useImperativeHandle, useRef, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { FieldFrame, fieldMessageId } from './field-frame';

export type InputProps = ComponentProps<'input'> & {
  label?: string;
  supportingText?: string;
  error?: string;
  /** Shows a search icon at the start, or a spinner while `loading`. */
  searchIcon?: boolean;
  loading?: boolean;
  /** Shows a clear button while the field has a value; Escape clears it too. */
  onClear?: () => void;
  clearLabel?: string;
  /** Content inside the frame after the text, such as a unit. */
  rightSlot?: ReactNode;
  /** Classes for the frame (width, flex). `className` styles the `<input>` itself. */
  containerClassName?: string;
};

export function Input({
  ref,
  id,
  className,
  label,
  supportingText,
  error,
  searchIcon = false,
  loading = false,
  onClear,
  clearLabel = 'Clear',
  rightSlot,
  containerClassName,
  disabled,
  onKeyDown,
  ...props
}: InputProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const inner = useRef<HTMLInputElement>(null);
  // The caller's ref (react-hook-form's, for example) gets the same <input> element.
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
    ref,
    () => inner.current,
    [],
  );
  const hasMessage = Boolean(error ?? supportingText);
  const canClear = Boolean(onClear) && !disabled && String(props.value ?? '') !== '';

  const clear = () => {
    onClear?.();
    inner.current?.focus();
  };

  return (
    <FieldFrame
      controlId={controlId}
      label={label}
      hint={supportingText}
      error={error}
      disabled={disabled}
      search={searchIcon}
      loading={loading}
      className={containerClassName}
      end={
        canClear || rightSlot ? (
          <>
            {canClear ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground"
                aria-label={clearLabel}
                // Keep the focus in the field while the button is pressed.
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onClick={clear}
              >
                <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
              </Button>
            ) : null}
            {rightSlot}
          </>
        ) : null
      }
    >
      <input
        ref={inner}
        id={controlId}
        data-slot="input"
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={hasMessage ? fieldMessageId(controlId) : undefined}
        className={cn(
          'text-foreground placeholder:text-muted-foreground h-10 w-full min-w-0 bg-transparent py-2 text-xs outline-none disabled:cursor-not-allowed',
          className,
        )}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && canClear) {
            event.preventDefault();
            clear();
          }
          onKeyDown?.(event);
        }}
        {...props}
      />
    </FieldFrame>
  );
}
