import type { APIRequestContext } from '@playwright/test';
import {
  BookingStatus,
  WEEKDAYS,
  type BookingDto,
  type PatientDto,
  type CreateBookingInput,
  type UserDto,
} from '@hypoxy/contracts';
import type { z } from 'zod';
import { createApi, type Api } from '@api/clients';
import type { ApiResult } from '@api/http';
import {
  bookingSchema,
  bookingSettingsSchema,
  bookingsSchema,
  daySlotsSchema,
  scheduleSchema,
} from '@api/schemas/bookings';
import { tokenSchema } from '@api/schemas/auth';
import { patientSchema } from '@api/schemas/patients';
import { sessionsSchema } from '@api/schemas/sessions';
import { userSchema } from '@api/schemas/users';
import { buildPatient } from '@data/patients';
import { buildStaff } from '@data/staff';

export interface Member<Person> {
  person: Person;
  api: Api;
  token: string;
}

/**
 * A doctor with two patients who belong to one worker only. Booking tests need their own
 * doctor: a booking takes a time away from everybody else, and a doctor runs one live session.
 */
export interface Clinic {
  doctor: Member<UserDto>;
  patient: Member<PatientDto>;
  otherPatient: Member<PatientDto>;
  /**
   * A free time of the doctor with its price, ready to book. Every call gives another one and
   * cancels the open bookings of both patients, because a patient has one at a time.
   */
  freeSlot: () => Promise<CreateBookingInput>;
  /** Books a free time for `patient`. */
  book: () => Promise<BookingDto>;
}

function parsed<T>(schema: z.ZodType<T>, action: string, result: ApiResult): T {
  const data = schema.safeParse(result.json);
  if (!data.success) throw new Error(`Setup: ${action} answered ${result.status} ${result.text}`);
  return data.data;
}

/** Creates the clinic, runs `use` and deletes it. Signs in three times (nginx: 30 a minute). */
export async function withClinic(
  request: APIRequestContext,
  admin: Api,
  use: (clinic: Clinic) => Promise<void>,
): Promise<void> {
  const signIn = async (email: string): Promise<{ token: string; api: Api }> => {
    const result = await createApi(request).auth.demoLoginByEmail(email);
    const token = parsed(tokenSchema, 'POST /auth/demo', result).accessToken;
    return { token, api: createApi(request, { token }) };
  };

  const patients: PatientDto[] = [];
  let doctorApi: Api | undefined;
  const person = parsed(userSchema, 'POST /users', await admin.users.create(buildStaff()));
  try {
    const doctor = { person, ...(await signIn(person.email)) };
    doctorApi = doctor.api;
    const addPatient = async (): Promise<Member<PatientDto>> => {
      const created = await doctor.api.patients.create(buildPatient());
      const patient = parsed(patientSchema, 'POST /patients', created);
      patients.push(patient);
      return { person: patient, ...(await signIn(patient.email)) };
    };
    const hours = WEEKDAYS.map((weekday) => ({ weekday, from: '08:00', to: '20:00' }));
    const saved = await doctor.api.schedule.replaceHours({ hours });
    parsed(scheduleSchema, 'PUT /schedule/hours', saved);
    const patient = await addPatient();
    const otherPatient = await addPatient();

    const handedOut = new Set<string>();
    const cancelOpen = async ({ api }: Member<PatientDto>): Promise<void> => {
      const mine = parsed(bookingsSchema, 'GET /bookings', await api.bookings.list());
      for (const { id, status } of mine) {
        if (status !== BookingStatus.Confirmed) continue;
        parsed(bookingSchema, 'PUT /bookings/{id}/cancel', await api.bookings.cancel(id));
      }
    };
    const freeSlot = async (): Promise<CreateBookingInput> => {
      await cancelOpen(patient);
      await cancelOpen(otherPatient);
      const days = parsed(
        daySlotsSchema,
        'GET /bookings/slots',
        await patient.api.bookings.slots(),
      );
      const slot = days
        .flatMap((day) => day.slots)
        .find((candidate) => candidate.available && !handedOut.has(candidate.startsAt));
      if (!slot) throw new Error('Setup: the doctor of the worker has no free time left');
      handedOut.add(slot.startsAt);
      const settings = parsed(
        bookingSettingsSchema,
        'GET /bookings/settings',
        await patient.api.bookings.settings(),
      );
      return { startsAt: slot.startsAt, endsAt: slot.endsAt, priceCents: settings.priceCents };
    };
    const book = async (): Promise<BookingDto> => {
      return parsed(
        bookingSchema,
        'POST /bookings',
        await patient.api.bookings.create(await freeSlot()),
      );
    };
    await use({ doctor, patient, otherPatient, freeSlot, book });
  } finally {
    await endLiveSessions(doctorApi);
    await removeClinic(admin, patients, person);
  }
}

/** A test that failed can leave a live session, and its patient could then not be deleted. */
async function endLiveSessions(doctor: Api | undefined): Promise<void> {
  const live = sessionsSchema.safeParse((await doctor?.sessions.active())?.json);
  for (const session of live.data ?? []) await doctor?.sessions.end(session.id);
}

async function removeClinic(admin: Api, patients: PatientDto[], doctor: UserDto): Promise<void> {
  const failures: string[] = [];
  const check = (action: string, result: ApiResult, ok: number[]): void => {
    if (!ok.includes(result.status)) {
      failures.push(`${action} answered ${result.status} ${result.text}`);
    }
  };
  // A patient with an upcoming booking cannot be deleted. 409: the booking is already closed.
  const list = bookingSchema.array().safeParse((await admin.bookings.list()).json);
  for (const booking of list.data ?? []) {
    if (booking.doctorId !== doctor.id) continue;
    check('cancel booking', await admin.bookings.cancel(booking.id), [200, 409]);
  }
  for (const { id } of patients) {
    check('DELETE /patients', await admin.patients.remove(id), [204, 404]);
  }
  check('DELETE /users', await admin.users.remove(doctor.id), [204, 404]);
  if (failures.length > 0) throw new Error(`Cleanup failed: ${failures.join('; ')}`);
}
