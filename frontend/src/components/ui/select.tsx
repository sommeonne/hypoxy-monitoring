import { Select as SelectPrimitive } from '@base-ui/react/select';
import { ArrowDown01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from '@/lib/utils';
import { useId, useState } from 'react';
import { FieldFrame, fieldMessageId } from './field-frame';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  options: readonly SelectOption[];
  value: string | null | undefined;
  onValueChange: (value: string | null) => void;
  placeholder?: string;
  label?: string;
  supportingText?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  'aria-label'?: string;
}

const EMPTY_VALUE = '__empty__';
const toInner = (value: string): string => (value === '' ? EMPTY_VALUE : value);
const fromInner = (value: string): string => (value === EMPTY_VALUE ? '' : value);

/**
 * A single-choice select in the outlined-field style of the other inputs. Built on the
 * Base UI select, so it has full keyboard support and a native-like popup on mobile.
 */
function Select({
  options,
  value,
  onValueChange,
  placeholder = 'Select…',
  label,
  supportingText,
  error,
  disabled,
  className,
  id,
  name,
  'aria-label': ariaLabel,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const generatedId = useId();
  const controlId = id ?? generatedId;
  // Base UI treats an empty string as "no value", so an explicit empty choice ("All groups",
  // "No group") travels under a sentinel value inside the select.
  const items = options.map((option) => ({ ...option, value: toInner(option.value) }));

  return (
    <SelectPrimitive.Root<string>
      items={items}
      value={value == null ? null : toInner(value)}
      onValueChange={(next) => {
        onValueChange(next == null ? null : fromInner(next));
      }}
      onOpenChange={setOpen}
      disabled={disabled}
      name={name}
    >
      <FieldFrame
        controlId={controlId}
        label={label}
        hint={supportingText}
        error={error}
        disabled={disabled}
        active={open}
        className={cn('w-full', className)}
      >
        <SelectPrimitive.Trigger
          id={controlId}
          aria-label={ariaLabel ?? label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || supportingText ? fieldMessageId(controlId) : undefined}
          data-slot="select-trigger"
          className="flex h-10 w-full min-w-0 cursor-pointer items-center gap-2 bg-transparent text-left text-xs outline-none data-disabled:cursor-not-allowed"
        >
          <SelectPrimitive.Value
            placeholder={placeholder}
            className="min-w-0 flex-1 truncate data-placeholder:text-muted-foreground"
          />
          <SelectPrimitive.Icon className="text-muted-foreground flex shrink-0 transition-transform data-popup-open:rotate-180">
            <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={2} className="size-4" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
      </FieldFrame>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          className="isolate z-50 outline-none"
          alignItemWithTrigger={false}
          sideOffset={6}
        >
          <SelectPrimitive.Popup
            data-slot="select-content"
            className="data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 ring-border-light bg-popover text-popover-foreground max-h-(--available-height) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-md p-1 shadow-md ring-1 duration-100 outline-none"
          >
            <SelectPrimitive.List>
              {items.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className="data-highlighted:bg-state-primary-hover data-highlighted:text-primary data-selected:font-semibold relative flex cursor-default items-center gap-2 rounded-sm py-2 pr-8 pl-2 text-xs outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50"
                >
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className="text-primary absolute right-2 flex">
                    <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} className="size-4" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export { Select, type SelectOption, type SelectProps };
