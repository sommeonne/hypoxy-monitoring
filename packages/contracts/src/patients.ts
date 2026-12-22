import type { IsoDateString } from './users';

export const Gender = {
  Male: 'Male',
  Female: 'Female',
} as const;
export type Gender = (typeof Gender)[keyof typeof Gender];
export const GENDERS: readonly Gender[] = Object.values(Gender);

export interface GroupDto {
  id: string;
  number: number;
  createdAt: IsoDateString;
}

export interface CreateGroupInput {
  number: number;
}

export interface PatientDto {
  id: string;
  cardNumber: string;
  firstName: string;
  lastName: string;
  patronymic: string | null;
  /** Calendar date, `YYYY-MM-DD`. */
  dateOfBirth: string;
  gender: Gender;
  groupId: string | null;
  group: GroupDto | null;
  height: number;
  weight: number;
  address: string;
  phone: string;
  email: string;
  baselineHeartRate: number | null;
  baselineRespiratoryRate: number | null;
  baselineTidalVolume: number | null;
  doctorId: string;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

/** What a patient tells about themselves: the part of the record they can fill in. */
export interface PatientProfileInput {
  firstName: string;
  lastName: string;
  patronymic?: string | null;
  /** Calendar date, `YYYY-MM-DD`. */
  dateOfBirth: string;
  gender: Gender;
  height: number;
  weight: number;
  address: string;
  phone: string;
  /** The patient signs in with this email. */
  email: string;
}

/** Resting values that a session compares the reaction to hypoxia with. */
export interface BaselineVitals {
  baselineHeartRate: number;
  baselineRespiratoryRate: number;
  baselineTidalVolume: number;
}

export interface PatientInput extends PatientProfileInput {
  cardNumber: string;
  groupId?: string | null;
  baselineHeartRate?: number | null;
  baselineRespiratoryRate?: number | null;
  baselineTidalVolume?: number | null;
}

type BaselineFields = {
  [K in keyof BaselineVitals]: number | null | undefined;
};

/** True when all three baseline vitals are on file. A session cannot start without them. */
export function hasBaselineVitals<T extends BaselineFields>(
  patient: T,
): patient is T & BaselineVitals {
  return (
    patient.baselineHeartRate != null &&
    patient.baselineRespiratoryRate != null &&
    patient.baselineTidalVolume != null
  );
}

export interface PatientFilters {
  cardNumber?: string;
  groupId?: string;
}

/** Limits for patient fields, shared by the API validation and the form. */
export const PATIENT_LIMITS = {
  height: { min: 50, max: 250 },
  weight: { min: 2, max: 400 },
  baselineHeartRate: { min: 20, max: 220 },
  baselineRespiratoryRate: { min: 4, max: 60 },
  baselineTidalVolume: { min: 100, max: 2000 },
} as const;

/** Age in full years on `today`. */
export function ageOn(dateOfBirth: string, today: Date = new Date()): number {
  const [year, month, day] = dateOfBirth.split('-').map(Number);
  if (!year || !month || !day) return Number.NaN;
  let age = today.getFullYear() - year;
  const beforeBirthday =
    today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}
