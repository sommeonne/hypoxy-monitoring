import { zodResolver } from '@hookform/resolvers/zod';
import { fullName, type PatientDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, type SyntheticEvent } from 'react';
import { FormProvider, useForm, type FieldErrors } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router';
import { patientsApi } from '@/api/patients';
import { FormDialog } from '@/components/common/form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { StepIndicator } from '@/components/ui/step-indicator';
import { useSteps } from '@/hooks/use-steps';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import {
  BaselineFields,
  BodyFields,
  ContactFields,
  GroupField,
  PersonalFields,
} from './patient-fields';
import {
  PATIENT_FORM_STEPS,
  firstStepWith,
  patientSchema,
  toPatientFormValues,
  type PatientFormOutput,
  type PatientFormValues,
} from './patient-schema';

const STEP_LABELS = PATIENT_FORM_STEPS.map((step) => step.label);

interface PatientFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this patient. Leave empty to add a new one. */
  patient?: PatientDto | null;
  /** The step to open first, for example the baseline vitals. */
  initialStep?: number;
}

/**
 * Adds or edits a patient in four short steps. A new patient goes step by step, and each
 * step is checked before the next one opens. When editing, every step opens at once and
 * the changes can be saved from any step.
 */
export function PatientFormDialog({
  open,
  onOpenChange,
  patient,
  initialStep = 0,
}: PatientFormDialogProps) {
  const isEdit = Boolean(patient);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const steps = useSteps(PATIENT_FORM_STEPS.length);
  const resetSteps = steps.reset;

  const form = useForm<PatientFormValues, unknown, PatientFormOutput>({
    resolver: zodResolver(patientSchema),
    defaultValues: toPatientFormValues(patient),
    mode: 'onTouched',
  });
  const { handleSubmit, reset, trigger, formState } = form;

  useEffect(() => {
    if (!open) return;
    reset(toPatientFormValues(patient));
    resetSteps({ start: initialStep, allCompleted: Boolean(patient) });
  }, [open, patient, initialStep, reset, resetSteps]);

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

  const step = PATIENT_FORM_STEPS[steps.current] ?? PATIENT_FORM_STEPS[0];

  async function next() {
    if (await trigger([...step.fields])) steps.completeCurrent();
  }

  const submit = handleSubmit(
    (values) => {
      save.mutate(values);
    },
    // Open the first step with a problem, so the message is in view.
    (errors: FieldErrors<PatientFormValues>) => {
      const index = firstStepWith(PATIENT_FORM_STEPS, Object.keys(errors));
      if (index >= 0) steps.goTo(index);
    },
  );

  function onFormSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter moves on while a new patient is not finished; it saves an edited one.
    if (!isEdit && !steps.isLast) void next();
    else void submit();
  }

  const saveLabel = isEdit ? 'Save changes' : 'Add patient';

  return (
    <FormDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) save.reset();
        onOpenChange(nextOpen);
      }}
      isDirty={formState.isDirty && !save.isSuccess}
      title={isEdit ? `Edit ${patient ? fullName(patient) : 'patient'}` : 'Add patient'}
      description={
        isEdit
          ? 'Changes apply to new sessions and reports.'
          : 'The patient signs in to their cabinet with the Google account of their email.'
      }
      className="sm:max-w-2xl"
    >
      <FormProvider {...form}>
        <form noValidate className="space-y-6" onSubmit={onFormSubmit}>
          <StepIndicator
            steps={STEP_LABELS}
            current={steps.current}
            completed={steps.completed}
            onStepClick={steps.goTo}
          />

          <section aria-label={step.label} className="min-h-56 space-y-3">
            {steps.current === 0 ? <PersonalFields withCardNumber /> : null}
            {steps.current === 1 ? (
              <ContactFields emailHint="Used for the patient's sign-in and session reports" />
            ) : null}
            {steps.current === 2 ? (
              <BodyFields>
                <GroupField />
              </BodyFields>
            ) : null}
            {steps.current === 3 ? (
              <>
                <p className="text-muted-foreground text-xs leading-5">
                  Resting values, measured before the first session. The reaction to hypoxia is
                  judged against them. You can add them later, but a session cannot start without
                  them.
                </p>
                <BaselineFields />
              </>
            ) : null}
          </section>

          {save.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{getErrorMessage(save.error)}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {steps.isFirst ? null : (
              <Button type="button" variant="ghost" onClick={steps.back}>
                Back
              </Button>
            )}
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              {steps.isLast ? null : (
                <Button
                  type="button"
                  variant={isEdit ? 'outline' : 'default'}
                  onClick={() => void next()}
                >
                  Next
                </Button>
              )}
              {isEdit || steps.isLast ? (
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? <Spinner data-icon="inline-start" /> : null}
                  {saveLabel}
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      </FormProvider>
    </FormDialog>
  );
}
