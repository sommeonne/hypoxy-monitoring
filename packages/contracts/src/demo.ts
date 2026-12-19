import { Gender, type PatientInput } from './patients';
import type { MeasurementInput } from './sessions';
import { UserRole } from './roles';
import type { DemoAccount } from './auth';

/**
 * Fixed ids for the demo data set. Every service seeds its own part of the data when
 * `DEMO_MODE=true`, and the ids keep the parts connected across the databases.
 */
export const DEMO_USERS = {
  admin: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@demo.hypoxy.app',
    firstName: 'Alex',
    lastName: 'Morgan',
  },
  doctor: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'doctor@demo.hypoxy.app',
    firstName: 'Olena',
    lastName: 'Kovalenko',
  },
  patient: {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'patient@demo.hypoxy.app',
  },
} as const;

export const DEMO_SPECIALIZATION = {
  id: '00000000-0000-4000-8000-000000000010',
  name: 'Sports medicine',
} as const;

export const DEMO_GROUPS = [
  { id: '00000000-0000-4000-8000-000000000021', number: 1 },
  { id: '00000000-0000-4000-8000-000000000022', number: 2 },
] as const;

export interface DemoPatient extends PatientInput {
  id: string;
}

export const DEMO_PATIENTS: readonly DemoPatient[] = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    cardNumber: 'HX-1001',
    firstName: 'Taras',
    lastName: 'Melnyk',
    patronymic: 'Ivanovych',
    dateOfBirth: '1991-04-12',
    gender: Gender.Male,
    groupId: DEMO_GROUPS[0].id,
    height: 182,
    weight: 78.5,
    address: '12 Khreshchatyk St, Kyiv',
    phone: '+380501112233',
    email: DEMO_USERS.patient.email,
    baselineHeartRate: 64,
    baselineRespiratoryRate: 14,
    baselineTidalVolume: 520,
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    cardNumber: 'HX-1002',
    firstName: 'Iryna',
    lastName: 'Shevchenko',
    patronymic: 'Petrivna',
    dateOfBirth: '1986-09-30',
    gender: Gender.Female,
    groupId: DEMO_GROUPS[0].id,
    height: 168,
    weight: 61,
    address: '5 Lychakivska St, Lviv',
    phone: '+380672223344',
    email: 'iryna.shevchenko@demo.hypoxy.app',
    baselineHeartRate: 70,
    baselineRespiratoryRate: 15,
    baselineTidalVolume: 480,
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    cardNumber: 'HX-1003',
    firstName: 'Andrii',
    lastName: 'Bondar',
    patronymic: null,
    dateOfBirth: '1978-01-22',
    gender: Gender.Male,
    groupId: DEMO_GROUPS[1].id,
    height: 175,
    weight: 88,
    address: '40 Derybasivska St, Odesa',
    phone: '+380933334455',
    email: 'andrii.bondar@demo.hypoxy.app',
    baselineHeartRate: null,
    baselineRespiratoryRate: null,
    baselineTidalVolume: null,
  },
];

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    role: UserRole.Admin,
    name: 'Alex Morgan',
    description: 'Manages doctors, groups and specializations',
  },
  {
    role: UserRole.Doctor,
    name: 'Dr. Olena Kovalenko',
    description: 'Runs live sessions for three patients',
  },
  {
    role: UserRole.Patient,
    name: 'Taras Melnyk',
    description: 'Sees their own sessions, results and doctor',
  },
];

export interface DemoSession {
  id: string;
  patientId: string;
  o2Percentage: number;
  startedAt: string;
  endedAt: string;
  notes: string | null;
  measurements: (MeasurementInput & { id: string; createdAt: string })[];
}

/** Small deterministic PRNG, so every service generates the same demo readings. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DemoSessionSpec {
  index: number;
  patientId: string;
  daysAgo: number;
  o2: number;
  minutes: number;
  notes: string | null;
}

const DEMO_SESSION_SPECS: readonly DemoSessionSpec[] = [
  {
    index: 1,
    patientId: '00000000-0000-4000-8000-000000000101',
    daysAgo: 21,
    o2: 16,
    minutes: 6,
    notes: 'First adaptation session. Tolerated well, no discomfort reported.',
  },
  {
    index: 2,
    patientId: '00000000-0000-4000-8000-000000000101',
    daysAgo: 14,
    o2: 14,
    minutes: 8,
    notes: 'Lowered O2 to 14%. Mild breathlessness in minute 5, settled quickly.',
  },
  {
    index: 3,
    patientId: '00000000-0000-4000-8000-000000000101',
    daysAgo: 7,
    o2: 12,
    minutes: 10,
    notes: null,
  },
  {
    index: 4,
    patientId: '00000000-0000-4000-8000-000000000101',
    daysAgo: 2,
    o2: 11,
    minutes: 10,
    notes: 'Short drop of SpO2 below 80% at the end. Keep 11% next time and extend by 2 minutes.',
  },
  {
    index: 5,
    patientId: '00000000-0000-4000-8000-000000000102',
    daysAgo: 10,
    o2: 15,
    minutes: 6,
    notes: null,
  },
  {
    index: 6,
    patientId: '00000000-0000-4000-8000-000000000103',
    daysAgo: 5,
    o2: 13,
    minutes: 6,
    notes: 'No baseline on file, so the reaction is compared with the first reading.',
  },
];

const SAMPLE_INTERVAL_SECONDS = 10;

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

/** Builds the demo sessions with their readings, relative to `now`. */
export function buildDemoSessions(now: Date = new Date()): DemoSession[] {
  return DEMO_SESSION_SPECS.map((spec) => {
    const random = mulberry32(spec.index * 7919);
    const start = new Date(now);
    start.setUTCDate(start.getUTCDate() - spec.daysAgo);
    start.setUTCHours(9 + spec.index, 0, 0, 0);
    const samples = Math.floor((spec.minutes * 60) / SAMPLE_INTERVAL_SECONDS);
    const hypoxia = (21 - spec.o2) / 12;
    const measurements = Array.from({ length: samples }, (_, i) => {
      const progress = i / Math.max(1, samples - 1);
      const depth = hypoxia * Math.min(1, progress * 1.6);
      const noise = (scale: number): number => (random() - 0.5) * 2 * scale;
      const spo2 = Math.round((97.5 - depth * 20 + noise(0.8)) * 10) / 10;
      const heartRate = Math.round(66 + depth * 38 + noise(2.5));
      const respiratoryRate = Math.round((14 + depth * 8 + noise(0.6)) * 10) / 10;
      const tidalVolume = Math.round(500 + depth * 230 + noise(15));
      const o2Percentage = Math.round((spec.o2 + noise(0.25)) * 10) / 10;
      return {
        id: `00000000-0000-4000-9${pad(spec.index, 3)}-${pad(i + 1, 12)}`,
        createdAt: new Date(start.getTime() + i * SAMPLE_INTERVAL_SECONDS * 1000).toISOString(),
        spo2,
        heartRate,
        respiratoryRate,
        tidalVolume,
        o2Percentage,
      };
    });
    const endedAt = new Date(start.getTime() + spec.minutes * 60 * 1000);
    return {
      id: `00000000-0000-4000-8000-0000000002${pad(spec.index, 2)}`,
      patientId: spec.patientId,
      o2Percentage: spec.o2,
      startedAt: start.toISOString(),
      endedAt: endedAt.toISOString(),
      notes: spec.notes,
      measurements,
    };
  });
}

/** Demo mode is on when the environment variable says so. */
export function isDemoMode(env: Record<string, string | undefined>): boolean {
  return env.DEMO_MODE === 'true';
}
