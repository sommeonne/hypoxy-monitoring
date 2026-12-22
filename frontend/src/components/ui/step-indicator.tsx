import { Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cn } from '@/lib/utils';

interface StepIndicatorProps {
  /** Step names, in order. */
  steps: readonly string[];
  current: number;
  /** Finished steps. They and the current step can be opened again. */
  completed: ReadonlySet<number>;
  onStepClick: (index: number) => void;
  className?: string;
}

function Line({ active, hidden }: { active: boolean; hidden: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'h-0.5 flex-1',
        hidden && 'invisible',
        active ? 'bg-primary' : 'bg-border-light',
      )}
    />
  );
}

/** Numbered steps of a wizard, joined by a line that fills as the steps are finished. */
export function StepIndicator({
  steps,
  current,
  completed,
  onStepClick,
  className,
}: StepIndicatorProps) {
  return (
    <ol aria-label="Steps" className={cn('flex', className)}>
      {steps.map((label, index) => {
        const done = completed.has(index);
        const isCurrent = index === current;
        const clickable = done || isCurrent;
        return (
          <li
            key={label}
            aria-current={isCurrent ? 'step' : undefined}
            className="flex min-w-0 flex-1 basis-0 flex-col items-center gap-2"
          >
            <div className="flex w-full items-center">
              <Line active={completed.has(index - 1)} hidden={index === 0} />
              <button
                type="button"
                disabled={!clickable}
                onClick={() => {
                  onStepClick(index);
                }}
                aria-label={`Step ${String(index + 1)}: ${label}${done ? ', done' : ''}`}
                className={cn(
                  'focus-visible:ring-ring flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  done || isCurrent
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-border-light text-muted-foreground',
                  isCurrent && done && 'ring-primary/25 ring-4',
                  clickable && !isCurrent && 'cursor-pointer hover:opacity-85',
                )}
              >
                {done ? (
                  <HugeiconsIcon icon={Tick02Icon} strokeWidth={3} className="size-4" />
                ) : (
                  index + 1
                )}
              </button>
              <Line active={done} hidden={index === steps.length - 1} />
            </div>
            <span
              className={cn(
                'px-1 text-center text-[11px] leading-tight sm:text-xs',
                isCurrent ? 'text-primary font-semibold' : 'text-muted-foreground',
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
