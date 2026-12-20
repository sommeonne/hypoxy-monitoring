import {
  Gender,
  SessionStatus,
  UserRole,
  type AccessTokenPayload,
  type MeasurementDto,
  type PatientDto,
  type SessionDto,
} from '@hypoxy/contracts';

function base64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** An unsigned JWT with the given claims. The browser never checks the signature. */
export function makeToken(overrides: Partial<AccessTokenPayload> = {}): string {
  const payload: AccessTokenPayload = {
    sub: 'user-1',
    role: UserRole.Doctor,
    email: 'doctor@example.com',
    firstName: 'Olena',
    lastName: 'Kovalenko',
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...overrides,
  };
  return `${base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64Url(JSON.stringify(payload))}.signature`;
}

export function makePatient(overrides: Partial<PatientDto> = {}): PatientDto {
  return {
    id: 'patient-1',
    cardNumber: 'HX-1001',
    firstName: 'Taras',
    lastName: 'Melnyk',
    patronymic: null,
    dateOfBirth: '1991-04-12',
    gender: Gender.Male,
    groupId: null,
    group: null,
    height: 182,
    weight: 78.5,
    address: '12 Khreshchatyk St, Kyiv',
    phone: '+380501112233',
    email: 'taras@example.com',
    baselineHeartRate: 64,
    baselineRespiratoryRate: 14,
    baselineTidalVolume: 520,
    doctorId: 'user-1',
    createdAt: '2026-11-01T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z',
    ...overrides,
  };
}

export function makeMeasurement(overrides: Partial<MeasurementDto> = {}): MeasurementDto {
  return {
    id: 'm-1',
    sessionId: 'session-1',
    patientId: 'patient-1',
    spo2: 95,
    heartRate: 72,
    respiratoryRate: 15,
    tidalVolume: 500,
    o2Percentage: 14,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

export function makeSession(overrides: Partial<SessionDto> = {}): SessionDto {
  return {
    id: 'session-1',
    patientId: 'patient-1',
    doctorId: 'user-1',
    status: SessionStatus.Completed,
    startedAt: '2026-12-01T10:00:00.000Z',
    endedAt: '2026-12-01T10:10:00.000Z',
    o2Percentage: 14,
    plannedDurationSeconds: 600,
    summary: {
      durationSeconds: 600,
      totalMeasurements: 60,
      alertCount: 0,
      spo2: { avg: 90, min: 84, max: 98 },
      heartRate: { avg: 80, min: 66, max: 96 },
      respiratoryRate: { avg: 16, min: 14, max: 19 },
      tidalVolume: { avg: 600, min: 500, max: 700 },
    },
    conclusion: 'Hypoxia tolerance normal, reaction normal',
    notes: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

/** A fetch Response with a JSON body. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** The URL of a fetch call, whatever form the caller used. */
export function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/** The JSON body of a fetch call, or undefined when it sent none. */
export function requestBody(init?: RequestInit): unknown {
  return typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
}
