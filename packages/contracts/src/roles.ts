/** Roles a person can sign in with. */
export const UserRole = {
  Admin: 'admin',
  Doctor: 'doctor',
  Patient: 'patient',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

/**
 * Every role a request can carry. `service` marks a call from one backend service to
 * another. The gateway strips identity headers from public requests, so a browser can
 * never send it.
 */
export const Role = {
  ...UserRole,
  Service: 'service',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const USER_ROLES: readonly UserRole[] = Object.values(UserRole);
export const ROLES: readonly Role[] = Object.values(Role);

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  doctor: 'Doctor',
  patient: 'Patient',
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Headers the gateway sets from the verified JWT before it proxies a request. */
export const IDENTITY_HEADERS = {
  userId: 'x-user-id',
  role: 'x-user-role',
  patientId: 'x-patient-id',
} as const;

/** Claims inside the access token that the user service signs. */
export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  firstName: string;
  lastName: string;
  /** Set only for patient accounts: the id of the patient record in patient-service. */
  patientId?: string;
  iat?: number;
  exp?: number;
}
