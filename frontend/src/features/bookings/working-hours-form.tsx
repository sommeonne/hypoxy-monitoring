import { zodResolver } from '@hookform/resolvers/zod';
import { WEEKDAYS, WEEKDAY_LABELS, type ScheduleDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { scheduleApi } from '@/api/bookings';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import {
  toWorkingHoursInput,
  toWorkingHoursValues,
  workingHoursSchema,
  type WorkingHoursValues,
} from './working-hours-schema';

export function WorkingHoursForm({ schedule }: { schedule: ScheduleDto }) {
  const queryClient = useQueryClient();
  const { control, register, handleSubmit, reset, formState } = useForm<WorkingHoursValues>({
    resolver: zodResolver(workingHoursSchema),
    defaultValues: toWorkingHoursValues(schedule.hours),
  });
  const days = useWatch({ control, name: 'days' });
  const blocker = useUnsavedChangesGuard(formState.isDirty);

  const save = useMutation({
    mutationFn: (values: WorkingHoursValues) =>
      scheduleApi.replaceHours(toWorkingHoursInput(values)),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.schedule, saved);
      reset(toWorkingHoursValues(saved.hours));
      toast.success('Working hours saved');
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Working hours</CardTitle>
        <CardDescription>
          Patients book inside these hours. Bookings that exist already stay.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="space-y-3"
          onSubmit={(event) => {
            void handleSubmit((values) => {
              save.mutate(values);
            })(event);
          }}
        >
          {WEEKDAYS.map((weekday, index) => {
            const name = WEEKDAY_LABELS[weekday];
            const errors = formState.errors.days?.[index];
            return (
              <div
                key={weekday}
                className="grid min-h-10 grid-cols-2 items-start gap-x-3 gap-y-1 sm:grid-cols-[8rem_1fr_1fr]"
              >
                <label className="col-span-2 flex h-10 cursor-pointer items-center gap-2 text-xs font-semibold sm:col-span-1">
                  <input
                    type="checkbox"
                    className="accent-primary size-4 cursor-pointer"
                    {...register(`days.${index}.works`)}
                  />
                  {name}
                </label>
                {days[index]?.works ? (
                  <>
                    <Input
                      type="time"
                      aria-label={`${name} from`}
                      error={errors?.from?.message}
                      {...register(`days.${index}.from`)}
                    />
                    <Input
                      type="time"
                      aria-label={`${name} to`}
                      error={errors?.to?.message}
                      {...register(`days.${index}.to`)}
                    />
                  </>
                ) : (
                  <span className="text-muted-foreground col-span-2 hidden h-10 items-center text-xs sm:flex">
                    Day off
                  </span>
                )}
              </div>
            );
          })}
          {save.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{getErrorMessage(save.error)}</AlertDescription>
            </Alert>
          ) : null}
          <Button type="submit" disabled={!formState.isDirty || save.isPending}>
            {save.isPending ? <Spinner data-icon="inline-start" /> : null}
            Save hours
          </Button>
        </form>
      </CardContent>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
        title="Discard changes?"
        description="Your working hours are not saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={() => blocker.proceed?.()}
      />
    </Card>
  );
}
