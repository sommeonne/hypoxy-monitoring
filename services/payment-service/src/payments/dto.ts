import { IsInt, IsNotEmpty, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { BOOKING_PRICE_CENTS, type CreatePaymentInput } from '@hypoxy/contracts';

export class CreatePaymentDto implements CreatePaymentInput {
  @IsUUID()
  bookingId!: string;

  @IsInt()
  @Min(BOOKING_PRICE_CENTS.min)
  @Max(BOOKING_PRICE_CENTS.max)
  amountCents!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  description!: string;
}
