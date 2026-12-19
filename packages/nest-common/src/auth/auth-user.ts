import { IDENTITY_HEADERS, Role, isRole } from '@hypoxy/contracts';
import { INTERNAL_TOKEN_HEADER, internalToken } from './internal-token';

/** The caller of a request, as the gateway (or a calling service) identified it. */
export interface AuthUser {
  id: string;
  role: Role;
  /** Set only when `role` is `patient`. */
  patientId: string | null;
}

/** Identity that one service uses when it calls another one. */
export const SERVICE_IDENTITY: AuthUser = Object.freeze({
  id: 'system',
  role: Role.Service,
  patientId: null,
});

type HeaderBag = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Reads the identity headers. Returns null when they are missing or invalid. */
export function readAuthUser(headers: HeaderBag): AuthUser | null {
  const id = single(headers[IDENTITY_HEADERS.userId]);
  const role = single(headers[IDENTITY_HEADERS.role]);
  if (!id || !isRole(role)) return null;
  const patientId = single(headers[IDENTITY_HEADERS.patientId]) ?? null;
  if (role === Role.Patient && !patientId) return null;
  return { id, role, patientId: role === Role.Patient ? patientId : null };
}

/** Headers that carry `user` to another service, with the internal token. */
export function identityHeaders(user: AuthUser): Record<string, string> {
  const headers: Record<string, string> = {
    [INTERNAL_TOKEN_HEADER]: internalToken(),
    [IDENTITY_HEADERS.userId]: user.id,
    [IDENTITY_HEADERS.role]: user.role,
  };
  if (user.patientId) headers[IDENTITY_HEADERS.patientId] = user.patientId;
  return headers;
}
