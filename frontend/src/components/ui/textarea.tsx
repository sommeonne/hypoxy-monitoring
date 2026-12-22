import { useId, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { FieldFrame, fieldMessageId } from './field-frame';

export type TextareaProps = ComponentProps<'textarea'> & {
  label?: string;
  supportingText?: string;
  error?: string;
};

/** A multi-line text field in the outlined frame. It grows with its content. */
export function Textarea({
  id,
  className,
  label,
  supportingText,
  error,
  disabled,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hasMessage = Boolean(error ?? supportingText);

  return (
    <FieldFrame
      controlId={controlId}
      label={label}
      hint={supportingText}
      error={error}
      disabled={disabled}
    >
      <textarea
        id={controlId}
        data-slot="textarea"
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={hasMessage ? fieldMessageId(controlId) : undefined}
        className={cn(
          'text-foreground placeholder:text-muted-foreground field-sizing-content min-h-20 w-full resize-none bg-transparent py-2 text-xs outline-none disabled:cursor-not-allowed',
          className,
        )}
        {...props}
      />
    </FieldFrame>
  );
}
