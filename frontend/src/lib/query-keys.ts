import type { PatientFilters, StaffRole } from '@hypoxy/contracts';

/** Every React Query key in one place, so invalidation never misses a spelling. */
export const queryKeys = {
  authConfig: ['auth', 'config'] as const,
  registrationDoctors: ['auth', 'registration', 'doctors'] as const,
  registrationTicket: (ticket: string) => ['auth', 'registration', 'ticket', ticket] as const,
  me: ['users', 'me'] as const,
  staff: (role?: StaffRole) => ['users', 'staff', role ?? 'all'] as const,
  staffAll: ['users', 'staff'] as const,
  doctorProfile: (doctorId: string) => ['users', 'profile', doctorId] as const,
  specializations: ['specializations'] as const,
  groups: ['groups'] as const,
  patients: (filters: PatientFilters = {}) =>
    ['patients', 'list', filters.cardNumber ?? '', filters.groupId ?? ''] as const,
  patientsAll: ['patients', 'list'] as const,
  patient: (patientId: string) => ['patients', 'detail', patientId] as const,
  bookings: ['bookings', 'list'] as const,
  bookingSlots: ['bookings', 'slots'] as const,
  paymentReturn: (bookingId: string) => ['bookings', 'payment-return', bookingId] as const,
  bookingSettings: ['bookings', 'settings'] as const,
  schedule: ['schedule'] as const,
  activeSessions: ['sessions', 'active'] as const,
  session: (sessionId: string) => ['sessions', 'detail', sessionId] as const,
  patientSessions: (patientId: string) => ['sessions', 'patient', patientId] as const,
  measurements: (sessionId: string) => ['measurements', sessionId] as const,
  sessionAlerts: (sessionId: string) => ['alerts', 'session', sessionId] as const,
};
