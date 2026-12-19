import type { MeasurementDto } from '@hypoxy/contracts';

/**
 * Adds a live reading to the list, oldest first. A reading that is already there (the
 * socket and a refetch can both deliver it) is not added twice.
 */
export function mergeMeasurement(
  list: readonly MeasurementDto[],
  measurement: MeasurementDto,
): MeasurementDto[] {
  if (list.some((existing) => existing.id === measurement.id)) return [...list];
  const time = new Date(measurement.createdAt).getTime();
  const last = list.at(-1);
  if (!last || new Date(last.createdAt).getTime() <= time) return [...list, measurement];
  const index = list.findIndex((existing) => new Date(existing.createdAt).getTime() > time);
  return [...list.slice(0, index), measurement, ...list.slice(index)];
}

export function latestMeasurement(
  list: readonly MeasurementDto[] | undefined,
): MeasurementDto | null {
  return list?.at(-1) ?? null;
}
