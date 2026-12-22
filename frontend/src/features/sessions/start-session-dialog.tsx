import { Alert02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  O2_SETTING_RANGE,
  fullName,
  hasBaselineVitals,
  type BookingDto,
  type PatientDto,
} from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router';
import { sessionsApi } from '@/api/sessions';
import { FormDialog } from '@/components/common/form-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { StepIndicator } from '@/components/ui/step-indicator';
import { BaselineForm } from '@/features/patients/baseline-form';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import {
  startSessionSchema,
  type StartSessionOutput,
  type StartSessionValues,
} from './start-session-schema';

const O2_PRESETS = [16, 14, 12, 10] as const;
const DURATION_PRESETS = [
  { minutes: 5, label: '5 min' },
  { minutes: 10, label: '10 min' },
  { minutes: 15, label: '15 min' },
  { minutes: 20, label: '20 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 0, label: 'No limit' },
] as const;
const DEFAULTS: StartSessionValues = { o2Percentage: '14', plannedMinutes: '10' };

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'ring-border h-8 cursor-pointer rounded-sm px-3 text-xs font-semibold ring-1 transition-colors',
        active
          ? 'bg-primary text-primary-foreground ring-primary'
          : 'bg-card hover:bg-state-primary-hover hover:text-primary hover:ring-primary',
      )}
    >
      {children}
    </button>
  );
}

const STEPS = ['Baseline vitals', 'Session settings'] as const;

export function StartSessionDialog({
  patient,
  booking,
  open,
  onOpenChange,
}: {
  patient: PatientDto;
  /** The booking that the session uses. */
  booking: BookingDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      isDirty={false}
      title="Start a session"
      description={`${fullName(patient)} · card ${patient.cardNumber}. Readings from the device go to this session until it ends.`}
    >
      {/* The dialog mounts its content on every open, so each start begins fresh. */}
      <StartSessionContent
        patient={patient}
        booking={booking}
        onDone={() => {
          onOpenChange(false);
        }}
      />
    </FormDialog>
  );
}

interface StartProps {
  patient: PatientDto;
  booking: BookingDto;
  onDone: () => void;
}

/**
 * A session compares the reaction to hypoxia with the patient's resting vitals. When they
 * are missing, the dialog asks for them first, then shows the session settings.
 */
function StartSessionContent({ patient, booking, onDone }: StartProps) {
  const [askBaseline] = useState(() => !hasBaselineVitals(patient));
  const [step, setStep] = useState<0 | 1>(askBaseline ? 0 : 1);

  return (
    <div className="space-y-5">
      {askBaseline ? (
        <StepIndicator
          steps={STEPS}
          current={step}
          completed={step === 1 ? new Set([0]) : new Set()}
          onStepClick={(index) => {
            if (index === 0) setStep(0);
          }}
        />
      ) : null}
      {step === 0 ? (
        <>
          <Alert variant="warning">
            <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} />
            <AlertTitle>Baseline vitals are missing</AlertTitle>
            <AlertDescription>
              A session judges the reaction to hypoxia against the patient’s resting values. Measure
              them at rest and enter them before you start.
            </AlertDescription>
          </Alert>
          <BaselineForm
            patient={patient}
            submitLabel="Save and continue"
            cancelButton={<DialogClose>Cancel</DialogClose>}
            onSaved={() => {
              toast.success('Baseline vitals saved');
              setStep(1);
            }}
          />
        </>
      ) : (
        <SessionSettingsForm patient={patient} booking={booking} onDone={onDone} />
      )}
    </div>
  );
}

function SessionSettingsForm({ patient, booking, onDone }: StartProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const form = useForm<StartSessionValues, unknown, StartSessionOutput>({
    resolver: zodResolver(startSessionSchema),
    defaultValues: DEFAULTS,
  });
  const { control, handleSubmit, formState } = form;

  const start = useMutation({
    mutationFn: (values: StartSessionOutput) =>
      sessionsApi.start({
        bookingId: booking.id,
        o2Percentage: values.o2Percentage,
        plannedDurationSeconds: values.plannedMinutes ? values.plannedMinutes * 60 : null,
      }),
    onSuccess: (session) => {
      queryClient.setQueryData(queryKeys.session(session.id), session);
      void queryClient.invalidateQueries({ queryKey: queryKeys.activeSessions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      void queryClient.invalidateQueries({ queryKey: queryKeys.patientSessions(patient.id) });
      toast.success('Session started');
      onDone();
      void navigate(`/sessions/${session.id}`);
    },
  });

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        void handleSubmit((values) => {
          start.mutate(values);
        })(event);
      }}
    >
      <Controller
        control={control}
        name="o2Percentage"
        render={({ field, fieldState }) => (
          <div className="space-y-2">
            <Input
              label="Inhaled O₂ concentration"
              inputMode="decimal"
              rightSlot={<span className="text-muted-foreground text-xs">%</span>}
              supportingText={`From ${String(O2_SETTING_RANGE.min)} to ${String(O2_SETTING_RANGE.max)} %. Lower means deeper hypoxia.`}
              error={fieldState.error?.message}
              {...field}
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label="O₂ presets">
              {O2_PRESETS.map((value) => (
                <Chip
                  key={value}
                  active={field.value === String(value)}
                  onClick={() => {
                    field.onChange(String(value));
                  }}
                >
                  {value} %
                </Chip>
              ))}
            </div>
          </div>
        )}
      />

      <Controller
        control={control}
        name="plannedMinutes"
        render={({ field, fieldState }) => (
          <div className="space-y-2">
            <Input
              label="Planned length"
              inputMode="numeric"
              placeholder="No limit"
              rightSlot={<span className="text-muted-foreground text-xs">min</span>}
              supportingText="The session ends by itself after this time. Leave empty to end it by hand."
              error={fieldState.error?.message}
              {...field}
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Length presets">
              {DURATION_PRESETS.map((preset) => (
                <Chip
                  key={preset.minutes}
                  active={
                    preset.minutes === 0
                      ? field.value === '' || field.value === '0'
                      : field.value === String(preset.minutes)
                  }
                  onClick={() => {
                    field.onChange(preset.minutes === 0 ? '' : String(preset.minutes));
                  }}
                >
                  {preset.label}
                </Chip>
              ))}
            </div>
          </div>
        )}
      />

      {start.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{getErrorMessage(start.error)}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <DialogClose>Cancel</DialogClose>
        <Button type="submit" disabled={start.isPending || formState.isSubmitting}>
          {start.isPending ? <Spinner data-icon="inline-start" /> : null}
          Start session
        </Button>
      </div>
    </form>
  );
}
