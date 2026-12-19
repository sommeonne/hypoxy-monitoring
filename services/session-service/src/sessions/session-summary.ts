import type { ConcludeInput, PatientDto, SessionStatsDto, SessionSummary } from '@hypoxy/contracts';

export const EMPTY_STATS: SessionStatsDto = {
  totalMeasurements: 0,
  spo2: { avg: null, min: null, max: null },
  heartRate: { avg: null, min: null, max: null },
  respiratoryRate: { avg: null, min: null, max: null },
  tidalVolume: { avg: null, min: null, max: null },
  first: null,
  last: null,
};

export function buildSummary(
  stats: SessionStatsDto,
  alertCount: number,
  startedAt: Date,
  endedAt: Date,
): SessionSummary {
  return {
    durationSeconds: Math.max(0, Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)),
    totalMeasurements: stats.totalMeasurements,
    alertCount,
    spo2: stats.spo2,
    heartRate: stats.heartRate,
    respiratoryRate: stats.respiratoryRate,
    tidalVolume: stats.tidalVolume,
  };
}

export function buildConcludeInput(
  stats: SessionStatsDto,
  o2Percentage: number | null,
  patient: Pick<
    PatientDto,
    'baselineHeartRate' | 'baselineRespiratoryRate' | 'baselineTidalVolume'
  > | null,
): ConcludeInput {
  return {
    finalSpo2: stats.last?.spo2 ?? null,
    finalHeartRate: stats.last?.heartRate ?? null,
    finalRespiratoryRate: stats.last?.respiratoryRate ?? null,
    finalTidalVolume: stats.last?.tidalVolume ?? null,
    o2Percentage,
    firstHeartRate: stats.first?.heartRate ?? null,
    firstRespiratoryRate: stats.first?.respiratoryRate ?? null,
    firstTidalVolume: stats.first?.tidalVolume ?? null,
    baselineHeartRate: patient?.baselineHeartRate ?? null,
    baselineRespiratoryRate: patient?.baselineRespiratoryRate ?? null,
    baselineTidalVolume: patient?.baselineTidalVolume ?? null,
  };
}
