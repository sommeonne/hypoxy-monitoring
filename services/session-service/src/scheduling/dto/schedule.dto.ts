import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  Matches,
  Max,
  Min,
  ValidateBy,
  ValidateNested,
  type ValidationArguments,
} from 'class-validator';
import {
  BOOKING_PRICE_CENTS,
  SLOT_MINUTES,
  WEEKDAYS,
  type BookingSettingsInput,
  type SlotMinutes,
  type Weekday,
  type WorkingHours,
  type WorkingHoursInput,
} from '@hypoxy/contracts';

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class BookingSettingsBody implements BookingSettingsInput {
  @ApiProperty({ enum: SLOT_MINUTES })
  @IsIn(SLOT_MINUTES)
  slotMinutes!: SlotMinutes;

  @ApiProperty({ minimum: BOOKING_PRICE_CENTS.min, maximum: BOOKING_PRICE_CENTS.max })
  @IsInt()
  @Min(BOOKING_PRICE_CENTS.min)
  @Max(BOOKING_PRICE_CENTS.max)
  priceCents!: number;
}

/** `HH:mm` strings compare in the right order. */
function IsAfterFrom(): PropertyDecorator {
  return ValidateBy({
    name: 'isAfterFrom',
    validator: {
      validate: (value: unknown, args?: ValidationArguments) =>
        typeof value === 'string' &&
        args?.object instanceof WorkingHoursEntry &&
        value > args.object.from,
      defaultMessage: () => 'The end must be after the start',
    },
  });
}

export class WorkingHoursEntry implements WorkingHours {
  @ApiProperty({ enum: WEEKDAYS, description: '1 is Monday' })
  @IsIn(WEEKDAYS)
  weekday!: Weekday;

  @ApiProperty({ example: '09:00' })
  @Matches(CLOCK_TIME, { message: 'from must be HH:mm' })
  from!: string;

  @ApiProperty({ example: '17:00' })
  @Matches(CLOCK_TIME, { message: 'to must be HH:mm' })
  @IsAfterFrom()
  to!: string;
}

export class WorkingHoursBody implements WorkingHoursInput {
  @ApiProperty({ type: [WorkingHoursEntry] })
  @IsArray()
  @ArrayMaxSize(WEEKDAYS.length)
  @ArrayUnique((entry: WorkingHoursEntry) => entry.weekday, {
    message: 'Each weekday can have one range',
  })
  @ValidateNested({ each: true })
  @Type(() => WorkingHoursEntry)
  hours!: WorkingHoursEntry[];
}

export class BlockedDayParams {
  @ApiProperty({ example: '2027-01-15' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  date!: string;
}
