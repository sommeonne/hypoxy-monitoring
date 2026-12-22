import {
  BookingStatus,
  CancelledBy,
  PaymentStatus,
  SLOT_MINUTES,
  WEEKDAYS,
  type BookingDto,
  type BookingSettingsDto,
  type DaySlotsDto,
  type ScheduleDto,
} from '@hypoxy/contracts';
import { z } from 'zod';
import { isoDateTime, uuid } from './common';
import { contract } from './contract';

export const bookingSchema = contract<BookingDto>()(
  z.strictObject({
    id: uuid,
    patientId: uuid,
    doctorId: uuid,
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    priceCents: z.number().int(),
    status: z.enum(BookingStatus),
    cancelledBy: z.enum(CancelledBy).nullable(),
    sessionId: uuid.nullable(),
    holdExpiresAt: isoDateTime.nullable(),
    paymentStatus: z.enum(PaymentStatus).nullable(),
    refundDue: z.boolean(),
    createdAt: isoDateTime,
  }),
);
export const bookingsSchema = z.array(bookingSchema);

export const bookingSettingsSchema = contract<BookingSettingsDto>()(
  z.strictObject({
    slotMinutes: z.literal(SLOT_MINUTES),
    priceCents: z.number().int(),
    timeZone: z.string(),
    onlinePayment: z.boolean(),
    demo: z.boolean(),
  }),
);

export const daySlotsSchema = z.array(
  contract<DaySlotsDto>()(
    z.strictObject({
      date: z.iso.date(),
      slots: z.array(
        z.strictObject({
          startsAt: isoDateTime,
          endsAt: isoDateTime,
          available: z.boolean(),
          taken: z.boolean(),
        }),
      ),
    }),
  ),
);

export const scheduleSchema = contract<ScheduleDto>()(
  z.strictObject({
    hours: z.array(
      z.strictObject({ weekday: z.literal(WEEKDAYS), from: z.string(), to: z.string() }),
    ),
    blockedDays: z.array(z.iso.date()),
  }),
);
