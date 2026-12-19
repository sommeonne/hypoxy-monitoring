import { describe, expect, it } from 'vitest';
import { makePatient } from '@/test/fixtures';
import { patientSchema, toPatientFormValues, type PatientFormValues } from './patient-schema';

const valid: PatientFormValues = toPatientFormValues(makePatient());

function issuesFor(values: Partial<PatientFormValues>): Record<string, string> {
  const result = patientSchema.safeParse({ ...valid, ...values });
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
  );
}

describe('patientSchema', () => {
  it('turns form strings into a request body', () => {
    const result = patientSchema.parse({
      ...valid,
      patronymic: '  ',
      groupId: '',
      height: ' 180 ',
      baselineHeartRate: '',
      email: ' taras@example.com ',
    });
    expect(result).toMatchObject({
      patronymic: null,
      groupId: null,
      height: 180,
      weight: 78.5,
      baselineHeartRate: null,
      baselineTidalVolume: 520,
      email: 'taras@example.com',
      gender: 'Male',
    });
  });

  it('round-trips a saved patient', () => {
    const patient = makePatient({ patronymic: 'Ivanovych', groupId: 'g-1' });
    expect(patientSchema.parse(toPatientFormValues(patient))).toMatchObject({
      patronymic: 'Ivanovych',
      groupId: 'g-1',
      height: patient.height,
    });
  });

  it('explains each problem in plain words', () => {
    expect(
      issuesFor({
        cardNumber: '',
        gender: '',
        email: 'nope',
        height: 'tall',
        weight: '1000',
        phone: 'abc',
      }),
    ).toEqual({
      cardNumber: 'Enter the card number',
      gender: 'Choose the gender',
      email: 'Enter a valid email address',
      height: 'Enter the height as a number',
      weight: 'The weight must be at most 400',
      phone: 'Enter a phone number, for example +380 50 123 4567',
    });
  });

  it('refuses dates of birth in the future', () => {
    const nextYear = new Date().getFullYear() + 1;
    expect(issuesFor({ dateOfBirth: `${String(nextYear)}-01-01` })).toEqual({
      dateOfBirth: 'Enter a real date of birth',
    });
    expect(issuesFor({ dateOfBirth: '' })).toEqual({ dateOfBirth: 'Enter the date of birth' });
  });

  it('checks the range of optional baselines', () => {
    expect(issuesFor({ baselineTidalVolume: '50' })).toEqual({
      baselineTidalVolume: 'The baseline tidal volume must be at least 100',
    });
  });
});
