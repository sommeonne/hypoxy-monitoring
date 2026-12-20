import {
  Gender,
  PATIENT_LIMITS,
  ageOn,
  type PatientDto,
  type RegistrationTicketDto,
} from '@hypoxy/contracts';
import { z } from 'zod';

interface Range {
  min: number;
  max: number;
}

function requiredText(message: string, max = 120) {
  return z
    .string()
    .trim()
    .min(1, message)
    .max(max, `Use at most ${String(max)} characters`);
}

function requiredNumber(label: string, range: Range) {
  return z
    .string()
    .trim()
    .min(1, `Enter the ${label}`)
    .transform(Number)
    .pipe(
      z
        .number(`Enter the ${label} as a number`)
        .min(range.min, `The ${label} must be at least ${String(range.min)}`)
        .max(range.max, `The ${label} must be at most ${String(range.max)}`),
    );
}

function optionalNumber(label: string, range: Range) {
  return z
    .string()
    .trim()
    .transform((value) => (value === '' ? null : Number(value)))
    .pipe(
      z
        .number(`Enter the ${label} as a number`)
        .min(range.min, `The ${label} must be at least ${String(range.min)}`)
        .max(range.max, `The ${label} must be at most ${String(range.max)}`)
        .nullable(),
    );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What a patient tells about themselves. The doctor's form and registration share it. */
const profileShape = {
  lastName: requiredText('Enter the last name', 60),
  firstName: requiredText('Enter the first name', 60),
  patronymic: z
    .string()
    .trim()
    .max(60, 'Use at most 60 characters')
    .transform((value) => (value === '' ? null : value)),
  dateOfBirth: z
    .string()
    .regex(ISO_DATE, { error: 'Enter the date of birth', abort: true })
    .refine((value) => {
      const age = ageOn(value);
      return Number.isFinite(age) && age >= 0 && age <= 120;
    }, 'Enter a real date of birth'),
  gender: z.string().pipe(z.enum([Gender.Male, Gender.Female], 'Choose the gender')),
  height: requiredNumber('height', PATIENT_LIMITS.height),
  weight: requiredNumber('weight', PATIENT_LIMITS.weight),
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s()-]{7,20}$/, 'Enter a phone number, for example +380 50 123 4567'),
  address: requiredText('Enter the address', 200),
};

export const patientSchema = z.object({
  cardNumber: requiredText('Enter the card number', 32),
  ...profileShape,
  groupId: z.string().transform((value) => (value === '' ? null : value)),
  baselineHeartRate: optionalNumber('baseline heart rate', PATIENT_LIMITS.baselineHeartRate),
  baselineRespiratoryRate: optionalNumber(
    'baseline respiratory rate',
    PATIENT_LIMITS.baselineRespiratoryRate,
  ),
  baselineTidalVolume: optionalNumber('baseline tidal volume', PATIENT_LIMITS.baselineTidalVolume),
});

export type PatientFormValues = z.input<typeof patientSchema>;
export type PatientFormOutput = z.output<typeof patientSchema>;

const numberText = (value: number | null | undefined): string =>
  value == null ? '' : String(value);

export function toPatientFormValues(patient?: PatientDto | null): PatientFormValues {
  return {
    cardNumber: patient?.cardNumber ?? '',
    lastName: patient?.lastName ?? '',
    firstName: patient?.firstName ?? '',
    patronymic: patient?.patronymic ?? '',
    dateOfBirth: patient?.dateOfBirth ?? '',
    gender: patient?.gender ?? '',
    groupId: patient?.groupId ?? '',
    height: numberText(patient?.height),
    weight: numberText(patient?.weight),
    email: patient?.email ?? '',
    phone: patient?.phone ?? '',
    address: patient?.address ?? '',
    baselineHeartRate: numberText(patient?.baselineHeartRate),
    baselineRespiratoryRate: numberText(patient?.baselineRespiratoryRate),
    baselineTidalVolume: numberText(patient?.baselineTidalVolume),
  };
}

/** The steps of the doctor's patient form, with the fields each step checks. */
export const PATIENT_FORM_STEPS = [
  {
    label: 'Personal details',
    fields: ['cardNumber', 'lastName', 'firstName', 'patronymic', 'dateOfBirth', 'gender'],
  },
  { label: 'Contacts', fields: ['email', 'phone', 'address'] },
  { label: 'Body and group', fields: ['height', 'weight', 'groupId'] },
  {
    label: 'Baseline vitals',
    fields: ['baselineHeartRate', 'baselineRespiratoryRate', 'baselineTidalVolume'],
  },
] as const satisfies readonly { label: string; fields: readonly (keyof PatientFormValues)[] }[];

export const BASELINE_STEP = PATIENT_FORM_STEPS.findIndex(
  (step) => step.label === 'Baseline vitals',
);

/** A new patient registers by themselves and chooses a doctor. */
export const registrationSchema = z.object({
  ...profileShape,
  doctorId: z.string().min(1, 'Choose a doctor'),
});

export type RegistrationFormValues = z.input<typeof registrationSchema>;
export type RegistrationFormOutput = z.output<typeof registrationSchema>;

export const REGISTRATION_STEPS = [
  { label: 'About you', fields: ['lastName', 'firstName', 'patronymic', 'dateOfBirth', 'gender'] },
  { label: 'Contacts', fields: ['email', 'phone', 'address'] },
  { label: 'Body', fields: ['height', 'weight'] },
  { label: 'Your doctor', fields: ['doctorId'] },
] as const satisfies readonly {
  label: string;
  fields: readonly (keyof RegistrationFormValues)[];
}[];

export function toRegistrationValues(
  ticket?: RegistrationTicketDto | null,
): RegistrationFormValues {
  return {
    lastName: ticket?.lastName ?? '',
    firstName: ticket?.firstName ?? '',
    patronymic: '',
    dateOfBirth: '',
    gender: '',
    height: '',
    weight: '',
    email: ticket?.email ?? '',
    phone: '',
    address: '',
    doctorId: '',
  };
}

/** All three resting values. A session cannot start without them. */
export const baselineSchema = z.object({
  baselineHeartRate: requiredNumber('heart rate', PATIENT_LIMITS.baselineHeartRate),
  baselineRespiratoryRate: requiredNumber(
    'respiratory rate',
    PATIENT_LIMITS.baselineRespiratoryRate,
  ),
  baselineTidalVolume: requiredNumber('tidal volume', PATIENT_LIMITS.baselineTidalVolume),
});

export type BaselineFormValues = z.input<typeof baselineSchema>;
export type BaselineFormOutput = z.output<typeof baselineSchema>;

export function toBaselineValues(patient: PatientDto): BaselineFormValues {
  return {
    baselineHeartRate: numberText(patient.baselineHeartRate),
    baselineRespiratoryRate: numberText(patient.baselineRespiratoryRate),
    baselineTidalVolume: numberText(patient.baselineTidalVolume),
  };
}

/** The first step that holds one of these fields, or -1. */
export function firstStepWith(
  steps: readonly { fields: readonly string[] }[],
  fieldNames: readonly string[],
): number {
  return steps.findIndex((step) => step.fields.some((field) => fieldNames.includes(field)));
}
