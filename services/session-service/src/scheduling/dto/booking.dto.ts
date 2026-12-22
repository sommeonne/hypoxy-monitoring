import { IsEnum, IsInt, IsISO8601, IsOptional } from 'class-validator';
import { BookingStatus, type CancelBookingInput, type CreateBookingInput } from '@hypoxy/contracts';

export class CreateBookingDto implements CreateBookingInput {
  /** The start of a free slot, as `GET /bookings/slots` returned it. */
  @IsISO8601({ strict: true, strictSeparator: true })
  startsAt!: string;

  @IsISO8601({ strict: true, strictSeparator: true })
  endsAt!: string;

  @IsInt()
  priceCents!: number;
}

export class CancelBookingDto implements CancelBookingInput {
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;
}
