import { IsNumber, IsOptional, ValidateIf } from 'class-validator';
import type { ConcludeInput, VitalValues } from '@hypoxy/contracts';

const notNull = (_object: object, value: unknown): boolean => value !== null && value !== undefined;

/** Every field is a number or null. */
function NullableNumber(): PropertyDecorator {
  return (target, key) => {
    IsOptional()(target, key);
    ValidateIf(notNull)(target, key);
    IsNumber()(target, key);
  };
}

export class VitalValuesDto implements VitalValues {
  @NullableNumber() spo2?: number | null;
  @NullableNumber() heartRate?: number | null;
  @NullableNumber() respiratoryRate?: number | null;
  @NullableNumber() tidalVolume?: number | null;
  @NullableNumber() o2Percentage?: number | null;
}

export class ConcludeDto implements ConcludeInput {
  @NullableNumber() finalSpo2!: number | null;
  @NullableNumber() finalHeartRate!: number | null;
  @NullableNumber() finalRespiratoryRate!: number | null;
  @NullableNumber() finalTidalVolume!: number | null;
  @NullableNumber() o2Percentage!: number | null;
  @NullableNumber() firstHeartRate!: number | null;
  @NullableNumber() firstRespiratoryRate!: number | null;
  @NullableNumber() firstTidalVolume!: number | null;
  @NullableNumber() baselineHeartRate!: number | null;
  @NullableNumber() baselineRespiratoryRate!: number | null;
  @NullableNumber() baselineTidalVolume!: number | null;
}
