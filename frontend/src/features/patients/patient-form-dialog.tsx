import { zodResolver } from '@hookform/resolvers/zod';
import { GENDERS, fullName, type PatientDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router';
import { patientsApi } from '@/api/patients';
import { FormDialog } from '@/components/common/form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import {
  patientSchema,
  toPatientFormValues,
  type PatientFormOutput,
  type PatientFormValues,
} from './patient-schema';
import { useGroupsQuery } from './queries';

interface PatientFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this patient. Leave empty to add a new one. */
  patient?: PatientDto | null;
}

function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="font-brand mb-3 text-xs font-semibold">{title}</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

const unit = (text: string) => <span className="text-muted-foreground text-xs">{text}</span>;

export function PatientFormDialog({ open, onOpenChange, patient }: PatientFormDialogProps) {
  const isEdit = Boolean(patient);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const groups = useGroupsQuery();

  const form = useForm<PatientFormValues, unknown, PatientFormOutput>({
    resolver: zodResolver(patientSchema),
    defaultValues: toPatientFormValues(patient),
    mode: 'onTouched',
  });
  const { register, control, handleSubmit, reset, formState } = form;
  const { errors, isDirty } = formState;

  useEffect(() => {
    if (open) reset(toPatientFormValues(patient));
  }, [open, patient, reset]);

  const save = useMutation({
    mutationFn: (input: PatientFormOutput) =>
      patient ? patientsApi.update(patient.id, input) : patientsApi.create(input),
    onSuccess: async (saved) => {
      queryClient.setQueryData(queryKeys.patient(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: queryKeys.patientsAll });
      toast.success(isEdit ? 'Patient saved' : `${fullName(saved)} added`);
      reset(toPatientFormValues(saved));
      onOpenChange(false);
      if (!isEdit) void navigate(`/patients/${saved.id}`);
    },
  });

  const genderOptions = useMemo<SelectOption[]>(
    () => GENDERS.map((g) => ({ value: g, label: g })),
    [],
  );
  const groupOptions = useMemo<SelectOption[]>(
    () => [
      { value: '', label: 'No group' },
      ...(groups.data ?? []).map((group) => ({
        value: group.id,
        label: `Group ${String(group.number)}`,
      })),
    ],
    [groups.data],
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) save.reset();
        onOpenChange(next);
      }}
      isDirty={isDirty && !save.isSuccess}
      title={isEdit ? 'Edit patient' : 'Add patient'}
      description={
        isEdit
          ? 'Changes apply to new sessions and reports.'
          : 'The patient signs in to their cabinet with the Google account of this email.'
      }
      className="sm:max-w-2xl"
    >
      <form
        noValidate
        className="space-y-6"
        onSubmit={(event) => {
          void handleSubmit((values) => {
            save.mutate(values);
          })(event);
        }}
      >
        <FieldGroup title="Identity">
          <Input
            label="Card number"
            autoComplete="off"
            error={errors.cardNumber?.message}
            {...register('cardNumber')}
          />
          <Input
            label="Last name"
            autoComplete="family-name"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
          <Input
            label="First name"
            autoComplete="given-name"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Patronymic"
            supportingText="Optional"
            autoComplete="additional-name"
            error={errors.patronymic?.message}
            {...register('patronymic')}
          />
          <Input
            label="Date of birth"
            type="date"
            max={new Date().toISOString().slice(0, 10)}
            error={errors.dateOfBirth?.message}
            {...register('dateOfBirth')}
          />
          <Controller
            control={control}
            name="gender"
            render={({ field, fieldState }) => (
              <Select
                label="Gender"
                options={genderOptions}
                value={field.value || null}
                onValueChange={(value) => {
                  field.onChange(value ?? '');
                  field.onBlur();
                }}
                error={fieldState.error?.message}
                placeholder="Choose"
              />
            )}
          />
        </FieldGroup>

        <FieldGroup title="Contact">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            supportingText="Used for the patient's sign-in and session reports"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Phone"
            type="tel"
            autoComplete="tel"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <div className="sm:col-span-2">
            <Input
              label="Address"
              autoComplete="street-address"
              error={errors.address?.message}
              {...register('address')}
            />
          </div>
        </FieldGroup>

        <FieldGroup title="Body and group">
          <Input
            label="Height"
            inputMode="decimal"
            rightSlot={unit('cm')}
            error={errors.height?.message}
            {...register('height')}
          />
          <Input
            label="Weight"
            inputMode="decimal"
            rightSlot={unit('kg')}
            error={errors.weight?.message}
            {...register('weight')}
          />
          <Controller
            control={control}
            name="groupId"
            render={({ field }) => (
              <Select
                label="Group"
                options={groupOptions}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value ?? '');
                }}
                placeholder="No group"
              />
            )}
          />
        </FieldGroup>

        <FieldGroup title="Baseline vitals">
          <p className="text-muted-foreground -mt-1 text-xs sm:col-span-2">
            Resting values judge the reaction to hypoxia. Leave them empty to compare with the first
            reading of each session.
          </p>
          <Input
            label="Heart rate"
            inputMode="numeric"
            rightSlot={unit('bpm')}
            error={errors.baselineHeartRate?.message}
            {...register('baselineHeartRate')}
          />
          <Input
            label="Respiratory rate"
            inputMode="decimal"
            rightSlot={unit('/min')}
            error={errors.baselineRespiratoryRate?.message}
            {...register('baselineRespiratoryRate')}
          />
          <Input
            label="Tidal volume"
            inputMode="numeric"
            rightSlot={unit('mL')}
            error={errors.baselineTidalVolume?.message}
            {...register('baselineTidalVolume')}
          />
        </FieldGroup>

        {save.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{getErrorMessage(save.error)}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (!isDirty) onOpenChange(false);
              else reset(toPatientFormValues(patient));
            }}
          >
            {isDirty ? 'Reset' : 'Cancel'}
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <Spinner data-icon="inline-start" /> : null}
            {isEdit ? 'Save changes' : 'Add patient'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
