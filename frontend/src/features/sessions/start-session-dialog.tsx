import { zodResolver } from '@hookform/resolvers/zod';
import { O2_SETTING_RANGE, fullName, type PatientDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router';
import { sessionsApi } from '@/api/sessions';
import { FormDialog } from '@/components/common/form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { ApiError, getErrorMessage } from '@/lib/api-client';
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

export function StartSessionDialog({
  patient,
  open,
  onOpenChange,
}: {
  patient: PatientDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const form = useForm<StartSessionValues, unknown, StartSessionOutput>({
    resolver: zodResolver(startSessionSchema),
    defaultValues: DEFAULTS,
  });
  const { control, handleSubmit, reset, formState } = form;

  useEffect(() => {
    if (open) reset(DEFAULTS);
  }, [open, reset]);

  const start = useMutation({
    mutationFn: (values: StartSessionOutput) =>
      sessionsApi.start({
        patientId: patient.id,
        o2Percentage: values.o2Percentage,
        plannedDurationSeconds: values.plannedMinutes ? values.plannedMinutes * 60 : null,
      }),
    onSuccess: (session) => {
      queryClient.setQueryData(queryKeys.session(session.id), session);
      void queryClient.invalidateQueries({ queryKey: queryKeys.activeSessions });
      void queryClient.invalidateQueries({ queryKey: queryKeys.patientSessions(patient.id) });
      toast.success('Session started');
      onOpenChange(false);
      void navigate(`/sessions/${session.id}`);
    },
  });

  const conflict = start.error instanceof ApiError && start.error.status === 409;

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) start.reset();
        onOpenChange(next);
      }}
      isDirty={false}
      title="Start a session"
      description={`${fullName(patient)} · card ${patient.cardNumber}. Readings from the device go to this session until it ends.`}
    >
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
            <AlertDescription>
              {conflict
                ? 'You already run a live session. End it before you start a new one.'
                : getErrorMessage(start.error)}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={start.isPending || formState.isSubmitting}>
            {start.isPending ? <Spinner data-icon="inline-start" /> : null}
            Start session
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
