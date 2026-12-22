import {
  DEMO_ACCOUNTS,
  DEMO_PATIENTS,
  DEMO_SPECIALIZATION,
  DEMO_USERS,
  ROLE_LABELS,
  UserRole,
  fullName,
  type DemoPatient,
} from '@hypoxy/contracts';

/**
 * The accounts and records that `DEMO_MODE=true` seeds. They come from
 * `@hypoxy/contracts`, the same source the services seed from. Tests read them and never
 * change or delete them.
 */
function demoPatient(index: number): DemoPatient {
  const patient = DEMO_PATIENTS[index];
  if (!patient) throw new Error(`The demo data set has no patient ${index}`);
  return patient;
}

const taras = demoPatient(0);

export const demo = {
  admin: {
    ...DEMO_USERS.admin,
    role: UserRole.Admin,
    name: fullName(DEMO_USERS.admin),
    roleLabel: ROLE_LABELS.admin,
  },
  doctor: {
    ...DEMO_USERS.doctor,
    role: UserRole.Doctor,
    name: fullName(DEMO_USERS.doctor),
    roleLabel: ROLE_LABELS.doctor,
    specialization: DEMO_SPECIALIZATION.name,
  },
  /** The patient account. Its record is the first demo patient. */
  patient: {
    ...DEMO_USERS.patient,
    role: UserRole.Patient,
    firstName: taras.firstName,
    lastName: taras.lastName,
    name: fullName(taras),
    roleLabel: ROLE_LABELS.patient,
    record: taras,
  },
  /** A patient of the same doctor who is not the signed-in patient. */
  otherPatient: demoPatient(1),
  /** The sign-in buttons, as `GET /api/auth/config` lists them. */
  accounts: DEMO_ACCOUNTS,
} as const;

/** Seeded sessions have fixed ids: session `n` of `DEMO_SESSION_SPECS` in the contracts. */
export function demoSessionId(index: number): string {
  return `00000000-0000-4000-8000-0000000002${String(index).padStart(2, '0')}`;
}

/** The one seeded session of `demo.otherPatient`. */
export const OTHER_PATIENT_SESSION_ID = demoSessionId(5);
