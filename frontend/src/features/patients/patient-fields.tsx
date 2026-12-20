import { GENDERS } from '@hypoxy/contracts';
import type { ReactNode } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import type { PatientFormValues } from './patient-schema';
import { useGroupsQuery } from './queries';

/*
 * Field groups for the wizard steps. The doctor's patient form and the patient's own
 * registration both use them, inside a FormProvider whose values include these fields.
 */

type PersonalValues = Pick<
  PatientFormValues,
  'lastName' | 'firstName' | 'patronymic' | 'dateOfBirth' | 'gender'
> & { cardNumber?: string };
type ContactValues = Pick<PatientFormValues, 'email' | 'phone' | 'address'>;
type BodyValues = Pick<PatientFormValues, 'height' | 'weight'>;
type BaselineValues = Pick<
  PatientFormValues,
  'baselineHeartRate' | 'baselineRespiratoryRate' | 'baselineTidalVolume'
>;

const GENDER_OPTIONS: SelectOption[] = GENDERS.map((gender) => ({ value: gender, label: gender }));

const unit = (text: string) => <span className="text-muted-foreground text-xs">{text}</span>;

export function StepGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>;
}

export function PersonalFields({ withCardNumber = false }: { withCardNumber?: boolean }) {
  const { register, control, formState } = useFormContext<PersonalValues>();
  const { errors } = formState;
  return (
    <StepGrid>
      {withCardNumber ? (
        <div className="sm:col-span-2">
          <Input
            label="Card number"
            autoComplete="off"
            supportingText="The number on the patient's clinic card"
            error={errors.cardNumber?.message}
            {...register('cardNumber')}
          />
        </div>
      ) : null}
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
        autoComplete="bday"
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
            options={GENDER_OPTIONS}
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
    </StepGrid>
  );
}

export function ContactFields({
  emailHint,
  emailReadOnly = false,
}: {
  emailHint: string;
  emailReadOnly?: boolean;
}) {
  const { register, formState } = useFormContext<ContactValues>();
  const { errors } = formState;
  return (
    <StepGrid>
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        readOnly={emailReadOnly}
        supportingText={emailHint}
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
    </StepGrid>
  );
}

export function BodyFields({ children }: { children?: ReactNode }) {
  const { register, formState } = useFormContext<BodyValues>();
  const { errors } = formState;
  return (
    <StepGrid>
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
      {children}
    </StepGrid>
  );
}

/** Patient groups are the clinic's: only the doctor's form shows this field. */
export function GroupField() {
  const { control } = useFormContext<Pick<PatientFormValues, 'groupId'>>();
  const groups = useGroupsQuery();
  const options: SelectOption[] = [
    { value: '', label: 'No group' },
    ...(groups.data ?? []).map((group) => ({
      value: group.id,
      label: `Group ${String(group.number)}`,
    })),
  ];
  return (
    <Controller
      control={control}
      name="groupId"
      render={({ field }) => (
        <Select
          label="Group"
          options={options}
          value={field.value}
          onValueChange={(value) => {
            field.onChange(value ?? '');
          }}
          placeholder="No group"
        />
      )}
    />
  );
}

/** The three resting vitals. Works with the optional and the required baseline schema. */
export function BaselineFields() {
  const { register, formState } = useFormContext<BaselineValues>();
  const { errors } = formState;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
    </div>
  );
}
