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
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
} from 'class-validator';
import { GENDERS, PATIENT_LIMITS, type Gender, type PatientProfileInput } from '@hypoxy/contracts';

export const trimValue = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
export const lowerTrimValue = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
export const emptyToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' && value.trim() === '' ? null : trimValue({ value });

/** For `@ValidateIf`: validate the field only when it has a value. */
export const notNull = (_object: object, value: unknown): boolean =>
  value !== null && value !== undefined;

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

/**
 * The fields a patient tells about themselves. The doctor's patient form and the patient's
 * own registration both extend this class, so the two can never check them differently.
 */
export class PatientProfileDto implements PatientProfileInput {
  @Transform(trimValue)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  firstName!: string;

  @Transform(trimValue)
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

  @IsNumber()
  @Min(PATIENT_LIMITS.height.min)
  @Max(PATIENT_LIMITS.height.max)
  height!: number;

  @IsNumber()
  @Min(PATIENT_LIMITS.weight.min)
  @Max(PATIENT_LIMITS.weight.max)
  weight!: number;

  @Transform(trimValue)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  address!: string;

  @Transform(trimValue)
  @Matches(/^\+?[0-9 ()-]{7,20}$/, { message: 'phone must be a valid phone number' })
  phone!: string;

  @ApiProperty({ description: 'The patient signs in to the patient portal with this email.' })
  @Transform(lowerTrimValue)
  @IsEmail()
  email!: string;
}
