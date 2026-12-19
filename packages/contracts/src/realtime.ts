import type { VitalValues } from './vitals';
import type { AlertDto, MeasurementDto, SessionDto } from './sessions';

/** Redis pub/sub channels between the services and the gateway. */
export const REDIS_CHANNELS = {
  measurements: 'measurements',
  alerts: 'alerts',
  sessions: 'sessions',
} as const;
export type RedisChannel = (typeof REDIS_CHANNELS)[keyof typeof REDIS_CHANNELS];

/** Redis stream that carries critical readings from analysis-service to alert-service. */
export const CRITICAL_ALERTS_STREAM = 'critical-alerts';

/** Redis key with the active session of a doctor. The device writes into that session. */
export const activeSessionKey = (doctorId: string): string => `session:doctor:${doctorId}`;

export interface ActiveSessionPointer {
  sessionId: string;
  doctorId: string;
  patientId: string;
}

export interface SessionJoinResult {
  ok: boolean;
  error?: string;
}

/** Socket.IO events from the gateway to the browser. */
export interface ServerToClientEvents {
  'measurement:new': (measurement: MeasurementDto) => void;
  'alert:new': (alert: AlertDto) => void;
  'session:updated': (session: SessionDto) => void;
}

/** Socket.IO events from the browser to the gateway. */
export interface ClientToServerEvents {
  'session:join': (sessionId: string, ack: (result: SessionJoinResult) => void) => void;
  'session:leave': (sessionId: string) => void;
}

export const socketRooms = {
  doctor: (doctorId: string) => `doctor:${doctorId}`,
  patient: (patientId: string) => `patient:${patientId}`,
  session: (sessionId: string) => `session:${sessionId}`,
} as const;

/** Entry on the critical-alerts stream. Stored as JSON in the `payload` field. */
export interface CriticalReading {
  patientId: string;
  sessionId: string;
  measurementId: string;
  values: VitalValues;
  reasons: string[];
}
