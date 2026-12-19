import type { MetricStats } from './sessions';

/** Payload that patient-service sends to user-service to keep a patient's sign-in account in step. */
export interface PatientAccountInput {
  email: string;
  firstName: string;
  lastName: string;
}

export interface VitalsSnapshot {
  spo2: number;
  heartRate: number;
  respiratoryRate: number;
  tidalVolume: number | null;
}

/** Aggregates device-service computes for a session. */
export interface SessionStatsDto {
  totalMeasurements: number;
  spo2: MetricStats;
  heartRate: MetricStats;
  respiratoryRate: MetricStats;
  tidalVolume: MetricStats;
  first: VitalsSnapshot | null;
  last: VitalsSnapshot | null;
}

export interface ConcludeInput {
  finalSpo2: number | null;
  finalHeartRate: number | null;
  finalRespiratoryRate: number | null;
  finalTidalVolume: number | null;
  o2Percentage: number | null;
  firstHeartRate: number | null;
  firstRespiratoryRate: number | null;
  firstTidalVolume: number | null;
  baselineHeartRate: number | null;
  baselineRespiratoryRate: number | null;
  baselineTidalVolume: number | null;
}

export interface ConclusionDto {
  conclusion: string;
}

export interface CountDto {
  count: number;
}
