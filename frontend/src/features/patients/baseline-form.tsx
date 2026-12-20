import { zodResolver } from '@hookform/resolvers/zod';
import type { PatientDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { patientsApi } from '@/api/patients';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { BaselineFields } from './patient-fields';
import {
  baselineSchema,
  toBaselineValues,
  type BaselineFormOutput,
  type BaselineFormValues,
} from './patient-schema';

/** Records the three resting vitals of a patient. All three are required. */
export function BaselineForm({
  patient,
  onSaved,
  submitLabel,
  cancelButton,
}: {
  patient: PatientDto;
  onSaved: (patient: PatientDto) => void;
  submitLabel: string;
  cancelButton?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const form = useForm<BaselineFormValues, unknown, BaselineFormOutput>({
    resolver: zodResolver(baselineSchema),
    defaultValues: toBaselineValues(patient),
    mode: 'onTouched',
  });

  const save = useMutation({
    mutationFn: (values: BaselineFormOutput) => patientsApi.setBaseline(patient.id, values),
    onSuccess: async (saved) => {
      queryClient.setQueryData(queryKeys.patient(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: queryKeys.patientsAll });
      onSaved(saved);
    },
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          void form.handleSubmit((values) => {
            save.mutate(values);
          })(event);
        }}
      >
        <BaselineFields />
        {save.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{getErrorMessage(save.error)}</AlertDescription>
          </Alert>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {cancelButton}
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <Spinner data-icon="inline-start" /> : null}
            {submitLabel}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
