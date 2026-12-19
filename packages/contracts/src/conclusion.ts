import type { ConcludeInput } from './internal';

/** A change of more than this percentage from the reference counts as an elevated reaction. */
export const REACTION_THRESHOLD_PERCENT = 30;

function changePercent(reference: number | null, final: number | null): number | null {
  if (reference === null || final === null || reference <= 0) return null;
  return (Math.abs(final - reference) / reference) * 100;
}

/** Tolerance from the final SpO₂ and the O₂ setting of the session. */
export function hypoxiaTolerance(finalSpo2: number | null, o2Percentage: number | null): string {
  if (finalSpo2 === null) return 'Hypoxia tolerance unknown (no data)';
  if (finalSpo2 > 85) return 'Hypoxia tolerance high';
  if (finalSpo2 >= 80) return 'Hypoxia tolerance normal';
  if (finalSpo2 >= 75) {
    const o2 = o2Percentage ?? 10;
    if (o2 <= 10) return 'Hypoxia tolerance moderately reduced';
    if (o2 <= 12) return 'Hypoxia tolerance reduced';
  }
  return 'Hypoxia tolerance sharply reduced';
}

/**
 * Reaction of heart and breathing. The reference is the patient's baseline, or the first
 * reading of the session when the patient has no baseline on file.
 */
export function bodyReaction(input: ConcludeInput): string {
  const isElevated = (change: number | null): boolean =>
    change !== null && change > REACTION_THRESHOLD_PERCENT;
  const heart = isElevated(
    changePercent(input.baselineHeartRate ?? input.firstHeartRate, input.finalHeartRate),
  );
  const breathing =
    isElevated(
      changePercent(
        input.baselineRespiratoryRate ?? input.firstRespiratoryRate,
        input.finalRespiratoryRate,
      ),
    ) ||
    isElevated(
      changePercent(input.baselineTidalVolume ?? input.firstTidalVolume, input.finalTidalVolume),
    );
  if (heart && breathing) return 'hemodynamic and respiratory reaction elevated';
  if (heart) return 'hemodynamic reaction elevated';
  if (breathing) return 'respiratory reaction elevated';
  return 'reaction normal';
}

export function concludeSession(input: ConcludeInput): string {
  return `${hypoxiaTolerance(input.finalSpo2, input.o2Percentage)}, ${bodyReaction(input)}`;
}
