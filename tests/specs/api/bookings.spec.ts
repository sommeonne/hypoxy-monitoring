import {
  BookingStatus,
  CancelledBy,
  DEFAULT_BOOKING_SETTINGS,
  SessionStatus,
} from '@hypoxy/contracts';
import { expect, test } from '@api/fixtures';
import { bookingSchema, bookingsSchema, daySlotsSchema } from '@api/schemas/bookings';
import { errorMessage } from '@api/schemas/common';
import { patientsSchema } from '@api/schemas/patients';
import { sessionSchema } from '@api/schemas/sessions';
import { demo } from '@data/demo';

// One worker for the whole file, so the clinic is created (and signs in) once.
test.describe.configure({ mode: 'default' });

const ONE_AT_A_TIME =
  'You already have a booking. You can book again after that visit, or when you cancel it.';
const FORBIDDEN = 'Your role cannot use this route';

test.describe('booking a time', () => {
  test('two patients who book one time at once: one gets it, the other is refused', async ({
    clinic,
  }) => {
    const offer = await clinic.freeSlot();

    const results = await Promise.all([
      clinic.patient.api.bookings.create(offer),
      clinic.otherPatient.api.bookings.create(offer),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    const refused = results.find((result) => result.status === 409);
    expect(errorMessage(refused?.json)).toBe('This time is already taken. Choose another one.');
  });

  test('a cancelled time is free again for another patient', async ({ clinic }) => {
    const booking = await clinic.book();
    const isFree = async (): Promise<boolean | undefined> => {
      const days = daySlotsSchema.parse((await clinic.otherPatient.api.bookings.slots()).json);
      return days.flatMap((day) => day.slots).find((s) => s.startsAt === booking.startsAt)
        ?.available;
    };
    expect(await isFree()).toBe(false);

    const cancelled = await clinic.patient.api.bookings.cancel(booking.id);

    expect(cancelled.status).toBe(200);
    expect(bookingSchema.parse(cancelled.json)).toMatchObject({
      status: BookingStatus.Cancelled,
      cancelledBy: CancelledBy.Patient,
    });
    expect(await isFree()).toBe(true);
  });

  test('a time outside the working hours is refused', async ({ clinic }) => {
    const offer = await clinic.freeSlot();
    const shifted = new Date(Date.parse(offer.startsAt) + 60_000).toISOString();

    const result = await clinic.patient.api.bookings.create({ ...offer, startsAt: shifted });

    expect(result.status).toBe(422);
    expect(errorMessage(result.json)).toBe('The doctor has no slot at this time');
  });

  test('a patient has one open booking at a time, also when two requests come at once', async ({
    clinic,
  }) => {
    const first = await clinic.freeSlot();
    const second = await clinic.freeSlot();
    const book = clinic.patient.api.bookings;

    const results = await Promise.all([book.create(first), book.create(second)]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    const refused = results.find((result) => result.status === 409);
    expect(errorMessage(refused?.json)).toBe(ONE_AT_A_TIME);
    const kept = bookingSchema.parse(results.find((result) => result.status === 201)?.json);
    expect((await book.cancel(kept.id)).status).toBe(200);
    expect((await book.create(second)).status).toBe(201);
  });

  test('a price that is not the current one is refused, and nothing is booked', async ({
    clinic,
  }) => {
    const offer = await clinic.freeSlot();

    const result = await clinic.patient.api.bookings.create({
      ...offer,
      priceCents: offer.priceCents - 1,
    });

    expect(result.status).toBe(409);
    expect(errorMessage(result.json)).toBe(
      'The price or the length has changed. Check the new details and book again.',
    );
    const mine = bookingsSchema.parse((await clinic.patient.api.bookings.list()).json);
    expect(mine.map((booking) => booking.startsAt)).not.toContain(offer.startsAt);
  });

  test('a day with a booking cannot be blocked', async ({ clinic }) => {
    const booking = await clinic.book();
    const days = daySlotsSchema.parse((await clinic.patient.api.bookings.slots()).json);
    const day = days.find((d) => d.slots.some((slot) => slot.startsAt === booking.startsAt));

    const result = await clinic.doctor.api.schedule.blockDay(day?.date ?? '');

    expect(result.status).toBe(409);
    expect(errorMessage(result.json)).toBe(
      'This day has bookings. Cancel them before you block it.',
    );
  });
});

test.describe('a session starts from a booking', () => {
  test('a booking starts one session, also when the doctor presses twice', async ({ clinic }) => {
    const booking = await clinic.book();
    const start = () =>
      clinic.doctor.api.sessions.start({ bookingId: booking.id, o2Percentage: 12 });

    const results = await Promise.all([start(), start()]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    const session = sessionSchema.parse(results.find((result) => result.status === 201)?.json);
    expect(session).toMatchObject({
      status: SessionStatus.Active,
      patientId: clinic.patient.person.id,
      doctorId: clinic.doctor.person.id,
    });
    const mine = bookingsSchema.parse((await clinic.patient.api.bookings.list()).json);
    expect(mine.find((b) => b.id === booking.id)).toMatchObject({
      status: BookingStatus.Used,
      sessionId: session.id,
    });

    // The next booking has to wait until the session has ended.
    const next = await clinic.freeSlot();
    const early = await clinic.patient.api.bookings.create(next);
    expect(early.status).toBe(409);
    expect(errorMessage(early.json)).toBe(
      'Your session is still running. You can book the next one when it has ended.',
    );

    const ended = await clinic.doctor.api.sessions.end(session.id);
    expect(ended.status).toBe(200);
    expect((await clinic.patient.api.bookings.create(next)).status).toBe(201);
    const again = await start();
    expect(again.status).toBe(409);
    expect(errorMessage(again.json)).toBe('A session already started from this booking');
  });

  test('a patient with an upcoming booking cannot be deleted', async ({ clinic }) => {
    await clinic.book();

    const result = await clinic.doctor.api.patients.remove(clinic.patient.person.id);

    expect(result.status).toBe(409);
    expect(errorMessage(result.json)).toBe(
      'Cancel the upcoming bookings before you delete this patient',
    );
  });
});

test.describe('who may see and change a booking', () => {
  test('a doctor does not see the patients of another doctor', async ({ clinic, doctorApi }) => {
    const own = patientsSchema.parse((await clinic.doctor.api.patients.list()).json);
    const listed = patientsSchema.parse((await doctorApi.patients.list()).json);
    const record = await doctorApi.patients.get(clinic.patient.person.id);
    const demoRecord = await clinic.doctor.api.patients.get(demo.patient.record.id);

    expect(own.map((p) => p.id).sort()).toEqual(
      [clinic.patient.person.id, clinic.otherPatient.person.id].sort(),
    );
    expect(listed.map((p) => p.id)).not.toContain(clinic.patient.person.id);
    expect(record.status).toBe(404);
    expect(demoRecord.status).toBe(404);
  });

  test('a booking of somebody else answers 404, as if it did not exist', async ({
    clinic,
    doctorApi,
  }) => {
    const booking = await clinic.book();

    const otherPatient = await clinic.otherPatient.api.bookings.cancel(booking.id);
    const otherDoctor = await doctorApi.bookings.cancel(booking.id);
    const start = await doctorApi.sessions.start({ bookingId: booking.id, o2Percentage: 12 });

    for (const result of [otherPatient, otherDoctor, start]) {
      expect(result.status).toBe(404);
      expect(errorMessage(result.json)).toBe('Booking not found');
    }
    const others = bookingsSchema.parse((await clinic.otherPatient.api.bookings.list()).json);
    expect(others.map((b) => b.id)).not.toContain(booking.id);
    const mine = bookingsSchema.parse((await clinic.patient.api.bookings.list()).json);
    expect(mine.find((b) => b.id === booking.id)?.status).toBe(BookingStatus.Confirmed);
  });

  test('an administrator sees every booking and can cancel it', async ({ clinic, adminApi }) => {
    const booking = await clinic.book();
    const all = bookingsSchema.parse((await adminApi.bookings.list()).json);
    expect(all.map((b) => b.id)).toContain(booking.id);

    const cancelled = await adminApi.bookings.cancel(booking.id);

    expect(cancelled.status).toBe(200);
    expect(bookingSchema.parse(cancelled.json).cancelledBy).toBe(CancelledBy.Admin);
  });

  test('each route refuses the roles it does not list', async ({
    adminApi,
    doctorApi,
    patientApi,
  }) => {
    const now = new Date().toISOString();
    const offer = { startsAt: now, endsAt: now, priceCents: 4000 };
    const refused = {
      'admin reads free times': await adminApi.bookings.slots(),
      'doctor reads free times': await doctorApi.bookings.slots(),
      'admin books': await adminApi.bookings.create(offer),
      'doctor books': await doctorApi.bookings.create(offer),
      'doctor changes the settings':
        await doctorApi.bookings.updateSettings(DEFAULT_BOOKING_SETTINGS),
      'patient changes the settings':
        await patientApi.bookings.updateSettings(DEFAULT_BOOKING_SETTINGS),
      'admin reads a schedule': await adminApi.schedule.get(),
      'patient changes working hours': await patientApi.schedule.replaceHours({ hours: [] }),
    };

    for (const [action, result] of Object.entries(refused)) {
      expect(result.status, action).toBe(403);
      expect(errorMessage(result.json), action).toBe(FORBIDDEN);
    }
  });
});
