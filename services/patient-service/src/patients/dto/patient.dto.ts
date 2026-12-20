import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  PATIENT_LIMITS,
  type BaselineVitals,
  type PatientFilters,
  type PatientInput,
  type SelfRegisteredPatientInput,
} from '@hypoxy/contracts';
import { PatientProfileDto, notNull, trimValue } from '@hypoxy/nest-common';

export { isFutureDate } from '@hypoxy/nest-common';

/** The doctor's patient form: the profile plus the clinic's own fields. */
export class PatientInputDto extends PatientProfileDto implements PatientInput {
  @ApiProperty({ example: 'HX-1001' })
  @Transform(trimValue)
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  cardNumber!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf(notNull)
  @IsUUID()
  groupId?: string | null;

  @IsOptional()
  @ValidateIf(notNull)
  @IsNumber()
  @Min(PATIENT_LIMITS.baselineHeartRate.min)
  @Max(PATIENT_LIMITS.baselineHeartRate.max)
  baselineHeartRate?: number | null;

  @IsOptional()
  @ValidateIf(notNull)
  @IsNumber()
  @Min(PATIENT_LIMITS.baselineRespiratoryRate.min)
  @Max(PATIENT_LIMITS.baselineRespiratoryRate.max)
  baselineRespiratoryRate?: number | null;

  @IsOptional()
  @ValidateIf(notNull)
  @IsNumber()
  @Min(PATIENT_LIMITS.baselineTidalVolume.min)
  @Max(PATIENT_LIMITS.baselineTidalVolume.max)
  baselineTidalVolume?: number | null;
}

/** All three baseline vitals, measured at rest. */
export class BaselineVitalsDto implements BaselineVitals {
  @IsNumber()
  @Min(PATIENT_LIMITS.baselineHeartRate.min)
  @Max(PATIENT_LIMITS.baselineHeartRate.max)
  baselineHeartRate!: number;

  @IsNumber()
  @Min(PATIENT_LIMITS.baselineRespiratoryRate.min)
  @Max(PATIENT_LIMITS.baselineRespiratoryRate.max)
  baselineRespiratoryRate!: number;

  @IsNumber()
  @Min(PATIENT_LIMITS.baselineTidalVolume.min)
  @Max(PATIENT_LIMITS.baselineTidalVolume.max)
  baselineTidalVolume!: number;
}

/** Service-to-service: a patient who registered and chose a doctor. */
export class SelfRegisteredPatientDto
  extends PatientProfileDto
  implements SelfRegisteredPatientInput
{
  @IsUUID()
  doctorId!: string;
}

export class PatientFiltersDto implements PatientFilters {
  @IsOptional()
  @Transform(trimValue)
  @IsString()
  @MaxLength(32)
  cardNumber?: string;

  @IsOptional()
  @IsUUID()
  groupId?: string;
}
