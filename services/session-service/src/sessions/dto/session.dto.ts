import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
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
  MAX_PLANNED_DURATION_SECONDS,
  O2_SETTING_RANGE,
  SESSION_NOTES_MAX_LENGTH,
  type StartSessionInput,
  type UpdateSessionNotesInput,
} from '@hypoxy/contracts';

const notNull = (_object: object, value: unknown): boolean => value !== null && value !== undefined;

export class StartSessionDto implements StartSessionInput {
  @IsUUID()
  patientId!: string;

  @ApiProperty({ minimum: O2_SETTING_RANGE.min, maximum: O2_SETTING_RANGE.max })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(O2_SETTING_RANGE.min)
  @Max(O2_SETTING_RANGE.max)
  o2Percentage!: number;

  @ApiPropertyOptional({ nullable: true, maximum: MAX_PLANNED_DURATION_SECONDS })
  @IsOptional()
  @ValidateIf(notNull)
  @IsInt()
  @Min(30)
  @Max(MAX_PLANNED_DURATION_SECONDS)
  plannedDurationSeconds?: number | null;
}

export class UpdateSessionNotesDto implements UpdateSessionNotesInput {
  @ApiProperty({ nullable: true, maxLength: SESSION_NOTES_MAX_LENGTH })
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value ?? null;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(SESSION_NOTES_MAX_LENGTH)
  notes!: string | null;
}
