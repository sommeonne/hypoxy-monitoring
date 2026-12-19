import { Gender, PATIENT_LIMITS, ageOn, type PatientDto } from '@hypoxy/contracts';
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

export const patientSchema = z.object({
  cardNumber: requiredText('Enter the card number', 32),
  lastName: requiredText('Enter the last name', 80),
  firstName: requiredText('Enter the first name', 80),
  patronymic: z
    .string()
    .trim()
    .max(80, 'Use at most 80 characters')
    .transform((value) => (value === '' ? null : value)),
  dateOfBirth: z
    .string()
    .regex(ISO_DATE, { error: 'Enter the date of birth', abort: true })
    .refine((value) => {
      const age = ageOn(value);
      return Number.isFinite(age) && age >= 0 && age <= 120;
    }, 'Enter a real date of birth'),
  gender: z.string().pipe(z.enum([Gender.Male, Gender.Female], 'Choose the gender')),
  groupId: z.string().transform((value) => (value === '' ? null : value)),
  height: requiredNumber('height', PATIENT_LIMITS.height),
  weight: requiredNumber('weight', PATIENT_LIMITS.weight),
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s()-]{7,20}$/, 'Enter a phone number, for example +380 50 123 4567'),
  address: requiredText('Enter the address', 200),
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
