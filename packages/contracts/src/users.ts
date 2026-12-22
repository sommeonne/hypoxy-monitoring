import type { UserRole } from './roles';

/** Dates in every DTO are ISO-8601 strings, as they travel over JSON. */
export type IsoDateString = string;

export interface SpecializationDto {
  id: string;
  name: string;
  createdAt: IsoDateString;
}

export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  specialization: SpecializationDto | null;
  /** Set only for patient accounts. */
  patientId: string | null;
  createdAt: IsoDateString;
}

/** Staff accounts that an administrator manages. Patient accounts are created by the system. */
export type StaffRole = Extract<UserRole, 'admin' | 'doctor'>;

export interface CreateStaffUserInput {
  firstName: string;
  lastName: string;
  email: string;
  role: StaffRole;
  specializationId?: string | null;
}

export interface UpdateStaffUserInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  specializationId?: string | null;
}

export interface CreateSpecializationInput {
  name: string;
}

/** What a patient sees about their doctor. */
export interface DoctorProfileDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  specialization: string | null;
}

export function fullName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`.trim();
}

export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0] ?? '')
    .join('');
  return letters.slice(0, 2).toUpperCase() || '?';
}
