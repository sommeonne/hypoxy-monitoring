import type { PaymentStatus } from './payment';
import type { IsoDateString } from './users';

export const BookingStatus = {
  /** Waits for the payment. */
  Held: 'held',
  Confirmed: 'confirmed',
  /** A session started from it. */
  Used: 'used',
  Cancelled: 'cancelled',
  /** The hold ended without a payment. */
  Expired: 'expired',
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  held: 'Waits for payment',
  confirmed: 'Confirmed',
  used: 'Done',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

/** Bookings that take the doctor's time. */
export const BLOCKING_BOOKING_STATUSES = [
  BookingStatus.Held,
  BookingStatus.Confirmed,
  BookingStatus.Used,
] as const;

export const CancelledBy = { Patient: 'patient', Doctor: 'doctor', Admin: 'admin' } as const;
export type CancelledBy = (typeof CancelledBy)[keyof typeof CancelledBy];

export const SLOT_MINUTES = [30, 45, 60, 90] as const;
export type SlotMinutes = (typeof SLOT_MINUTES)[number];

/** Prices are whole euro cents. */
export const BOOKING_PRICE_CENTS = { min: 100, max: 100_000 } as const;
export const DEFAULT_BOOKING_SETTINGS: BookingSettingsInput = { slotMinutes: 60, priceCents: 4000 };

/** A slot can be booked from one hour to 14 days ahead. */
export const BOOKING_LEAD_MS = 60 * 60 * 1000;
export const BOOKING_HORIZON_DAYS = 14;
/** A patient who cancels this long before the slot, or earlier, gets a refund. */
export const REFUND_LIMIT_MS = 24 * 60 * 60 * 1000;
/** A session can start this long before its slot. */
export const EARLY_START_MS = 15 * 60 * 1000;

export interface BookingDto {
  id: string;
  patientId: string;
  doctorId: string;
  startsAt: IsoDateString;
  endsAt: IsoDateString;
  priceCents: number;
  status: BookingStatus;
  cancelledBy: CancelledBy | null;
  sessionId: string | null;
  /** When an unpaid booking gives its time back. Null when it never waited for a payment. */
  holdExpiresAt: IsoDateString | null;
  /** Null when the booking has no online payment. */
  paymentStatus: PaymentStatus | null;
  /** The cancellation gives the money back. The refund itself can still be on its way. */
  refundDue: boolean;
  createdAt: IsoDateString;
}

/** A free slot and the price, as the patient saw them. The server refuses other values. */
export interface CreateBookingInput {
  startsAt: IsoDateString;
  endsAt: IsoDateString;
  priceCents: number;
}

/** The status that the user saw. A payment in another tab can change what a cancellation costs. */
export interface CancelBookingInput {
  status?: BookingStatus;
}

export interface BookingSettingsInput {
  slotMinutes: SlotMinutes;
  priceCents: number;
}

export interface BookingSettingsDto extends BookingSettingsInput {
  /** IANA name. All slots and working hours are in this zone. */
  timeZone: string;
  onlinePayment: boolean;
  /** Demo servers let a session start at any time before the slot. */
  demo: boolean;
}

/** 1 is Monday, 7 is Sunday. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

/** One range per weekday, as `HH:mm` in clinic time. */
export interface WorkingHours {
  weekday: Weekday;
  from: string;
  to: string;
}

export interface WorkingHoursInput {
  hours: WorkingHours[];
}

export interface ScheduleDto {
  hours: WorkingHours[];
  /** `YYYY-MM-DD` in clinic time. */
  blockedDays: string[];
}

export interface SlotDto {
  startsAt: IsoDateString;
  endsAt: IsoDateString;
  /** The patient can book it now. */
  available: boolean;
  /** Another booking has this time. */
  taken: boolean;
}

/** A day without slots is a day off. */
export interface DaySlotsDto {
  date: string;
  slots: SlotDto[];
}

/** Whether a cancellation at `now` gives the money back. */
export function isRefundable(
  startsAt: IsoDateString,
  cancelledBy: CancelledBy,
  now: number = Date.now(),
): boolean {
  return (
    cancelledBy !== CancelledBy.Patient || new Date(startsAt).getTime() - now >= REFUND_LIMIT_MS
  );
}

/** The patient did not come: nobody used the confirmed booking before its end. */
export function isMissed(
  booking: Pick<BookingDto, 'status' | 'endsAt'>,
  now: number = Date.now(),
): boolean {
  return booking.status === BookingStatus.Confirmed && new Date(booking.endsAt).getTime() <= now;
}

/** When a session can start from a booking. `from` is null when there is no earliest time. */
export function startWindow(
  booking: { startsAt: IsoDateString | Date; endsAt: IsoDateString | Date },
  { demo }: { demo: boolean },
): { from: Date | null; until: Date } {
  return {
    from: demo ? null : new Date(new Date(booking.startsAt).getTime() - EARLY_START_MS),
    until: new Date(booking.endsAt),
  };
}
