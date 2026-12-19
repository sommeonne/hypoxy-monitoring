import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import {
  GENDERS,
  PATIENT_LIMITS,
  type Gender,
  type PatientFilters,
  type PatientInput,
} from '@hypoxy/contracts';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
const lowerTrim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
const emptyToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && value.trim() === '' ? null : trim({ value });

const notNull = (_object: object, value: unknown): boolean => value !== null && value !== undefined;

/** True when a `YYYY-MM-DD` date is after today (UTC). */
export function isFutureDate(date: string, today: Date = new Date()): boolean {
  return date > today.toISOString().slice(0, 10);
}

function IsNotFutureDate(): PropertyDecorator {
  return ValidateBy({
    name: 'isNotFutureDate',
    validator: {
      validate: (value: unknown) => typeof value === 'string' && !isFutureDate(value),
      defaultMessage: () => 'Date of birth cannot be in the future',
    },
  });
}

export class PatientInputDto implements PatientInput {
  @ApiProperty({ example: 'HX-1001' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  cardNumber!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  firstName!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  lastName!: string;

  @ApiPropertyOptional({ nullable: true })
  @Transform(emptyToNull)
  @IsOptional()
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(60)
  patronymic?: string | null;

  @ApiProperty({ example: '1990-05-17' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'dateOfBirth must be YYYY-MM-DD' })
  @IsNotFutureDate()
  dateOfBirth!: string;

  @ApiProperty({ enum: GENDERS })
  @IsIn(GENDERS)
  gender!: Gender;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @ValidateIf(notNull)
  @IsUUID()
  groupId?: string | null;

  @IsNumber()
  @Min(PATIENT_LIMITS.height.min)
  @Max(PATIENT_LIMITS.height.max)
  height!: number;

  @IsNumber()
  @Min(PATIENT_LIMITS.weight.min)
  @Max(PATIENT_LIMITS.weight.max)
  weight!: number;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  address!: string;

  @Transform(trim)
  @Matches(/^\+?[0-9 ()-]{7,20}$/, { message: 'phone must be a valid phone number' })
  phone!: string;

  @ApiProperty({ description: 'The patient signs in to the patient portal with this email.' })
  @Transform(lowerTrim)
  @IsEmail()
  email!: string;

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

export class PatientFiltersDto implements PatientFilters {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  cardNumber?: string;

  @IsOptional()
  @IsUUID()
  groupId?: string;
}
