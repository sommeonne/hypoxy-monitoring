import type { IsoDateString } from './users';
import type { VitalValues } from './vitals';

export const SessionStatus = {
  Active: 'active',
  Completed: 'completed',
  Cancelled: 'cancelled',
} as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

export const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  active: 'Live',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export interface MetricStats {
  avg: number | null;
  min: number | null;
  max: number | null;
}

export interface SessionSummary {
  durationSeconds: number;
  totalMeasurements: number;
  alertCount: number;
  spo2: MetricStats;
  heartRate: MetricStats;
  respiratoryRate: MetricStats;
  tidalVolume: MetricStats;
}

export interface SessionDto {
  id: string;
  patientId: string;
  doctorId: string;
  status: SessionStatus;
  startedAt: IsoDateString;
  endedAt: IsoDateString | null;
  o2Percentage: number | null;
  plannedDurationSeconds: number | null;
  summary: SessionSummary | null;
  conclusion: string | null;
  notes: string | null;
  createdAt: IsoDateString;
}

export interface StartSessionInput {
  /** A confirmed booking of the doctor. It names the patient. */
  bookingId: string;
  o2Percentage: number;
  /** Leave empty for a session without a time limit. */
  plannedDurationSeconds?: number | null;
}

export interface UpdateSessionNotesInput {
  notes: string | null;
}

export const SESSION_NOTES_MAX_LENGTH = 5000;
/** Longest session a doctor can plan, in seconds (2 hours). */
export const MAX_PLANNED_DURATION_SECONDS = 2 * 60 * 60;

export interface MeasurementDto {
  id: string;
  sessionId: string;
  patientId: string;
  spo2: number;
  heartRate: number;
  respiratoryRate: number;
  tidalVolume: number | null;
  o2Percentage: number | null;
  createdAt: IsoDateString;
}

export interface MeasurementInput {
  spo2: number;
  heartRate: number;
  respiratoryRate: number;
  tidalVolume?: number | null;
  o2Percentage?: number | null;
}

export const AlertLevel = {
  Critical: 'CRITICAL',
} as const;
export type AlertLevel = (typeof AlertLevel)[keyof typeof AlertLevel];

export interface AlertDto {
  id: string;
  patientId: string;
  sessionId: string;
  doctorId: string | null;
  measurementId: string;
  level: AlertLevel;
  values: VitalValues;
  /** Human-readable reasons, one per vital outside its limits. */
  reasons: string[];
  createdAt: IsoDateString;
}

/** Seconds between two ISO dates, or until now when `end` is empty. */
export function elapsedSeconds(
  start: IsoDateString,
  end?: IsoDateString | null,
  now = Date.now(),
): number {
  const endMs = end ? new Date(end).getTime() : now;
  return Math.max(0, Math.floor((endMs - new Date(start).getTime()) / 1000));
}

/** `mm:ss`, or `h:mm:ss` for an hour or more. Negative values get a leading minus. */
export function formatDuration(totalSeconds: number): string {
  const sign = totalSeconds < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(totalSeconds));
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const seconds = abs % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${sign}${hours}:${mm}:${ss}` : `${sign}${mm}:${ss}`;
}

/** Average, minimum and maximum of the values that are present, rounded to `decimals`. */
export function metricStats(
  values: readonly (number | null | undefined)[],
  decimals = 1,
): MetricStats {
  const present = values.filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value),
  );
  if (present.length === 0) return { avg: null, min: null, max: null };
  const factor = 10 ** decimals;
  const round = (value: number): number => Math.round(value * factor) / factor;
  const sum = present.reduce((total, value) => total + value, 0);
  return {
    avg: round(sum / present.length),
    min: round(Math.min(...present)),
    max: round(Math.max(...present)),
  };
}
