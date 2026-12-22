import { Alert02Icon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegistrationMode, type RegistrationTicketDto } from '@hypoxy/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { SyntheticEvent } from 'react';
import { Controller, FormProvider, useForm, type FieldErrors } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router';
import { authApi } from '@/api/auth';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ButtonAnchor } from '@/components/ui/button-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { StepIndicator } from '@/components/ui/step-indicator';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { useSteps } from '@/hooks/use-steps';
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard';
import { ApiError, getErrorMessage } from '@/lib/api-client';
import { setAccessToken } from '@/lib/auth-store';
import { queryKeys } from '@/lib/query-keys';
import { BodyFields, ContactFields, PersonalFields } from '@/features/patients/patient-fields';
import {
  REGISTRATION_STEPS,
  firstStepWith,
  registrationSchema,
  toRegistrationValues,
  type RegistrationFormOutput,
  type RegistrationFormValues,
} from '@/features/patients/patient-schema';
import { AuthLayout, GoogleIcon } from './auth-layout';
import { DoctorPicker } from './doctor-picker';

const STEP_LABELS = REGISTRATION_STEPS.map((step) => step.label);

function SignInLink() {
  return (
    <p className="text-muted-foreground text-center text-xs">
      Already registered?{' '}
      <Link to="/login" className="text-primary font-semibold hover:underline">
        Sign in
      </Link>
    </p>
  );
}

function ContinueWithGoogle() {
  return (
    <ButtonAnchor variant="outline" className="w-full" href={authApi.googleSignInUrl}>
      <GoogleIcon />
      Continue with Google
    </ButtonAnchor>
  );
}

/**
 * Patients register by themselves and choose their doctor. With Google sign-in on, the
 * page starts with Google, which sends the browser back here with a ticket for its email.
 */
export function RegisterPage() {
  useDocumentTitle('Create an account');
  const [params] = useSearchParams();
  const ticket = params.get('ticket');
  const config = useQuery({ queryKey: queryKeys.authConfig, queryFn: authApi.config, retry: 1 });
  const mode = config.data?.registration;
  const ticketQuery = useQuery({
    queryKey: queryKeys.registrationTicket(ticket ?? ''),
    queryFn: () => authApi.readRegistrationTicket({ ticket: ticket ?? '' }),
    enabled: mode === RegistrationMode.Google && Boolean(ticket),
    retry: false,
    staleTime: Infinity,
  });

  let content;
  if (config.isPending || (ticketQuery.isEnabled && ticketQuery.isPending)) {
    content = (
      <Card className="gap-5 py-6">
        <CardContent className="space-y-4 px-6">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    );
  } else if (config.isError) {
    content = (
      <Alert variant="destructive">
        <AlertDescription>{getErrorMessage(config.error)}</AlertDescription>
      </Alert>
    );
  } else if (mode === RegistrationMode.Closed) {
    content = (
      <Card className="gap-3 py-6">
        <CardHeader className="px-6">
          <CardTitle className="text-lg">Registration is closed</CardTitle>
          <CardDescription>
            On this server, doctors add their patients. Ask your doctor to add you, then sign in
            with the email they used.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  } else if (mode === RegistrationMode.Google && !ticket) {
    content = (
      <Card className="gap-5 py-6">
        <CardHeader className="px-6">
          <CardTitle className="text-lg">Create your patient account</CardTitle>
          <CardDescription>
            Start with your Google account. You sign in with it, and its email gets your session
            reports.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6">
          <ContinueWithGoogle />
        </CardContent>
      </Card>
    );
  } else if (ticketQuery.isError) {
    content = (
      <Card className="gap-5 py-6">
        <CardHeader className="px-6">
          <CardTitle className="text-lg">The registration link has expired</CardTitle>
          <CardDescription>{getErrorMessage(ticketQuery.error)}</CardDescription>
        </CardHeader>
        <CardContent className="px-6">
          <ContinueWithGoogle />
        </CardContent>
      </Card>
    );
  } else {
    content = (
      <RegistrationWizard
        ticket={mode === RegistrationMode.Google ? ticket : null}
        prefill={ticketQuery.data ?? null}
      />
    );
  }

  return (
    <AuthLayout wide>
      {content}
      <SignInLink />
    </AuthLayout>
  );
}

function RegistrationWizard({
  ticket,
  prefill,
}: {
  ticket: string | null;
  prefill: RegistrationTicketDto | null;
}) {
  const steps = useSteps(REGISTRATION_STEPS.length);
  const form = useForm<RegistrationFormValues, unknown, RegistrationFormOutput>({
    resolver: zodResolver(registrationSchema),
    defaultValues: toRegistrationValues(prefill),
    mode: 'onTouched',
  });
  const { control, handleSubmit, trigger, setError, formState } = form;

  const register = useMutation({
    mutationFn: (values: RegistrationFormOutput) => authApi.register({ ...values, ticket }),
    onSuccess: ({ accessToken }) => {
      // The page redirects to the cabinet as soon as the session exists.
      if (!setAccessToken(accessToken)) {
        throw new Error('The server sent a token the app cannot read.');
      }
      toast.success('Your account is ready. Welcome!');
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        setError('email', { message: error.message });
        steps.goTo(firstStepWith(REGISTRATION_STEPS, ['email']));
      }
    },
  });
  const blocker = useUnsavedChangesGuard(formState.isDirty && !register.isSuccess);

  const step = REGISTRATION_STEPS[steps.current] ?? REGISTRATION_STEPS[0];

  async function next() {
    if (await trigger([...step.fields])) steps.completeCurrent();
  }

  const submit = handleSubmit(
    (values) => {
      register.mutate(values);
    },
    (errors: FieldErrors<RegistrationFormValues>) => {
      const index = firstStepWith(REGISTRATION_STEPS, Object.keys(errors));
      if (index >= 0) steps.goTo(index);
    },
  );

  function onFormSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (steps.isLast) void submit();
    else void next();
  }

  const conflict = register.error instanceof ApiError && register.error.status === 409;

  return (
    <Card className="gap-5 py-6">
      <CardHeader className="px-6">
        <CardTitle className="text-lg">Create your patient account</CardTitle>
        <CardDescription>
          Tell us about yourself and choose your doctor. The doctor adds your clinic card and
          resting vitals at the first visit.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 px-6">
        {ticket ? null : (
          <Alert>
            <HugeiconsIcon icon={InformationCircleIcon} strokeWidth={2} />
            <AlertTitle>Demo server</AlertTitle>
            <AlertDescription>
              There is no Google sign-in here, so the account has no password. You stay signed in on
              this device until you sign out.
            </AlertDescription>
          </Alert>
        )}

        <FormProvider {...form}>
          <form noValidate className="space-y-6" onSubmit={onFormSubmit}>
            <StepIndicator
              steps={STEP_LABELS}
              current={steps.current}
              completed={steps.completed}
              onStepClick={steps.goTo}
            />

            <section aria-label={step.label} className="min-h-56">
              {steps.current === 0 ? <PersonalFields /> : null}
              {steps.current === 1 ? (
                <ContactFields
                  emailReadOnly={Boolean(ticket)}
                  emailHint={
                    ticket
                      ? 'From your Google account. You sign in with it.'
                      : 'You sign in with this email. Session reports go to it.'
                  }
                />
              ) : null}
              {steps.current === 2 ? <BodyFields /> : null}
              {steps.current === 3 ? (
                <Controller
                  control={control}
                  name="doctorId"
                  render={({ field, fieldState }) => (
                    <DoctorPicker
                      value={field.value}
                      onChange={(doctorId) => {
                        field.onChange(doctorId);
                      }}
                      error={fieldState.error?.message}
                    />
                  )}
                />
              ) : null}
            </section>

            {register.isError && !conflict ? (
              <Alert variant="destructive">
                <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} />
                <AlertTitle>Could not create the account</AlertTitle>
                <AlertDescription>{getErrorMessage(register.error)}</AlertDescription>
              </Alert>
            ) : null}

            <div className="flex items-center gap-2">
              {steps.isFirst ? null : (
                <Button type="button" variant="ghost" onClick={steps.back}>
                  Back
                </Button>
              )}
              <Button type="submit" className="ml-auto" disabled={register.isPending}>
                {register.isPending ? <Spinner data-icon="inline-start" /> : null}
                {steps.isLast ? 'Create account' : 'Next'}
              </Button>
            </div>
          </form>
        </FormProvider>
      </CardContent>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked') blocker.reset();
        }}
        title="Leave the registration?"
        description="What you entered is not saved."
        confirmLabel="Leave"
        cancelLabel="Stay"
        destructive
        onConfirm={() => {
          if (blocker.state === 'blocked') blocker.proceed();
        }}
      />
    </Card>
  );
}
