import { fullName } from '@hypoxy/contracts';
import { bookingSettingsSchema, scheduleSchema } from '@api/schemas/bookings';
import { sessionsSchema } from '@api/schemas/sessions';
import { clinicDateTime, clinicDay, clinicTime } from '@data/clinic-time';
import { expect, test } from '@ui/fixtures';

// One worker for the whole file, so the clinic is created (and signs in) once.
test.describe.configure({ mode: 'default' });

test.describe('patient: bookings', () => {
  test('a patient books a free time, sees it and cancels it', async ({
    clinic,
    signInWith,
    bookPage,
    myBookingsPage,
    toasts,
  }) => {
    const settings = bookingSettingsSchema.parse(
      (await clinic.patient.api.bookings.settings()).json,
    );
    const { startsAt } = await clinic.freeSlot();
    const when = clinicDateTime(startsAt, settings.timeZone);
    await signInWith(clinic.patient.token);
    await bookPage.open();

    await bookPage.choose(
      clinicDay(startsAt, settings.timeZone),
      clinicTime(startsAt, settings.timeZone),
    );
    await expect(bookPage.summary).toContainText(when);
    await expect(bookPage.summary).toContainText(`€${(settings.priceCents / 100).toFixed(2)}`);
    await bookPage.bookButton.click();

    await myBookingsPage.expectLoaded();
    await expect(myBookingsPage.upcoming.at(when)).toContainText('Confirmed');

    await myBookingsPage.upcoming.requestCancel(when);
    await myBookingsPage.confirmDialog.confirm('Cancel booking');

    await expect(toasts.withText('Booking cancelled')).toBeVisible();
    await expect(myBookingsPage.past.at(when)).toContainText('Cancelled');
  });

  test('a time that somebody else just took shows a message and is not free any more', async ({
    clinic,
    signInWith,
    bookPage,
  }) => {
    const { timeZone } = bookingSettingsSchema.parse(
      (await clinic.patient.api.bookings.settings()).json,
    );
    const offer = await clinic.freeSlot();
    const { startsAt } = offer;
    const day = clinicDay(startsAt, timeZone);
    const time = clinicTime(startsAt, timeZone);
    await signInWith(clinic.patient.token);
    await bookPage.open();
    await bookPage.choose(day, time);
    const faster = await clinic.otherPatient.api.bookings.create(offer);
    expect(faster.status).toBe(201);

    await bookPage.bookButton.click();

    await expect(bookPage.error).toHaveText('This time is already taken. Choose another one.');
    await expect(bookPage.time(day, `${time}, taken`)).toBeDisabled();
  });
});

test.describe('doctor: schedule', () => {
  test('a doctor starts a session from a booking', async ({
    clinic,
    signInWith,
    schedulePage,
    page,
  }) => {
    const { timeZone } = bookingSettingsSchema.parse(
      (await clinic.doctor.api.bookings.settings()).json,
    );
    const booking = await clinic.book();
    const when = clinicDateTime(booking.startsAt, timeZone);
    await signInWith(clinic.doctor.token);
    await schedulePage.open();
    await expect(schedulePage.upcoming.at(when)).toContainText(fullName(clinic.patient.person));

    await schedulePage.upcoming.requestStart(when);
    await schedulePage.confirmStart();

    await expect(page).toHaveURL(/\/sessions\/[0-9a-f-]{36}$/);
    const [session] = sessionsSchema.parse((await clinic.doctor.api.sessions.active()).json);
    expect(session?.patientId).toBe(clinic.patient.person.id);
    await expect(page).toHaveURL(`/sessions/${session?.id ?? ''}`);
    const ended = await clinic.doctor.api.sessions.end(session?.id ?? '');
    expect(ended.status).toBe(200);
  });

  test('a doctor changes the working hours, and they are kept', async ({
    clinic,
    signInWith,
    schedulePage,
    toasts,
  }) => {
    await signInWith(clinic.doctor.token);
    await schedulePage.open();

    await schedulePage.workingDay('Sunday').uncheck();
    await schedulePage.to('Saturday').fill('15:30');
    await schedulePage.saveHoursButton.click();

    await expect(toasts.withText('Working hours saved')).toBeVisible();
    await schedulePage.open();
    await expect(schedulePage.workingDay('Sunday')).not.toBeChecked();
    await expect(schedulePage.from('Sunday')).toHaveCount(0);
    await expect(schedulePage.to('Saturday')).toHaveValue('15:30');
    const { hours } = scheduleSchema.parse((await clinic.doctor.api.schedule.get()).json);
    expect(hours.map((day) => day.weekday)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
