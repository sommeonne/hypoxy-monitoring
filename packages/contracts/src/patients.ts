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

export interface PatientInput {
  cardNumber: string;
  firstName: string;
  lastName: string;
  patronymic?: string | null;
  dateOfBirth: string;
  gender: Gender;
  groupId?: string | null;
  height: number;
  weight: number;
  address: string;
  phone: string;
  email: string;
  baselineHeartRate?: number | null;
  baselineRespiratoryRate?: number | null;
  baselineTidalVolume?: number | null;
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
