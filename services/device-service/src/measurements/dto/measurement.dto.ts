import { IsNumber, IsOptional, Max, Min, ValidateIf } from 'class-validator';
import type { MeasurementInput } from '@hypoxy/contracts';

const notNull = (_object: object, value: unknown): boolean => value !== null && value !== undefined;

/** Physically possible ranges. Critical limits are checked later by analysis-service. */
export class MeasurementInputDto implements MeasurementInput {
  @IsNumber()
  @Min(0)
  @Max(100)
  spo2!: number;

  @IsNumber()
  @Min(0)
  @Max(300)
  heartRate!: number;

  @IsNumber()
  @Min(0)
  @Max(120)
  respiratoryRate!: number;

  @IsOptional()
  @ValidateIf(notNull)
  @IsNumber()
  @Min(0)
  @Max(5000)
  tidalVolume?: number | null;

  @IsOptional()
  @ValidateIf(notNull)
  @IsNumber()
  @Min(0)
  @Max(100)
  o2Percentage?: number | null;
}
