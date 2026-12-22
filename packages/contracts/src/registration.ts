import type { PatientProfileInput } from './patients';

/**
 * How new patients can register on this server:
 * - `google`: with a Google account, so the email is verified;
 * - `open`: with any email (demo servers without Google sign-in);
 * - `closed`: not at all; a doctor adds patients.
 */
export const RegistrationMode = {
  Google: 'google',
  Open: 'open',
  Closed: 'closed',
} as const;
export type RegistrationMode = (typeof RegistrationMode)[keyof typeof RegistrationMode];

/** A doctor a new patient can choose. Public, so it has no contact details. */
export interface DoctorOptionDto {
  id: string;
  firstName: string;
  lastName: string;
  specialization: string | null;
}

/** The Google profile behind a registration ticket, to fill in the form. */
export interface RegistrationTicketDto {
  email: string;
  firstName: string;
  lastName: string;
}

export interface ReadRegistrationTicketInput {
  ticket: string;
}

export interface RegisterPatientInput extends PatientProfileInput {
  doctorId: string;
  /** From the Google callback. Required when the mode is `google`. */
  ticket?: string | null;
}

/** Service-to-service: patient-service stores a patient who registered by themselves. */
export interface SelfRegisteredPatientInput extends PatientProfileInput {
  doctorId: string;
}
