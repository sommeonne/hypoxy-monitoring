import {
  BOOKING_PRICE_CENTS,
  SLOT_MINUTES,
  type BookingSettingsDto,
  type BookingSettingsInput,
} from '@hypoxy/contracts';
import { z } from 'zod';

const PRICE_MESSAGE = 'Enter a price from €1.00 to €1000.00';

export const bookingSettingsSchema = z.object({
  slotMinutes: z.coerce.number<string>().pipe(z.literal(SLOT_MINUTES)),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,4}([.,]\d{1,2})?$/, PRICE_MESSAGE)
    .transform((value) => Math.round(Number(value.replace(',', '.')) * 100))
    .refine(
      (cents) => cents >= BOOKING_PRICE_CENTS.min && cents <= BOOKING_PRICE_CENTS.max,
      PRICE_MESSAGE,
    ),
});
export type BookingSettingsValues = z.input<typeof bookingSettingsSchema>;
export type BookingSettingsOutput = z.output<typeof bookingSettingsSchema>;

export function toBookingSettingsValues(settings: BookingSettingsDto): BookingSettingsValues {
  return {
    slotMinutes: String(settings.slotMinutes),
    price: (settings.priceCents / 100).toFixed(2),
  };
}

export function toBookingSettingsInput(values: BookingSettingsOutput): BookingSettingsInput {
  return { slotMinutes: values.slotMinutes, priceCents: values.price };
}
