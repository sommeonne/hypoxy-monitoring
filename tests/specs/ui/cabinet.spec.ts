import { sessionsSchema } from '@api/schemas/sessions';
import { demo } from '@data/demo';
import { expect, test } from '@ui/fixtures';

test.use({ role: 'patient' });

test.describe('patient cabinet', () => {
  test('the overview greets the patient by first name', async ({ cabinetPage }) => {
    await cabinetPage.openOverview();

    await expect(cabinetPage.heading).toHaveText(
      new RegExp(`^Good (morning|afternoon|evening), ${demo.patient.firstName}$`),
    );
  });

  test("the profile page shows the patient's own card and a way to write to their doctor", async ({
    cabinetPage,
  }) => {
    const record = demo.patient.record;

    await cabinetPage.openProfile();

    await expect(cabinetPage.heading).toHaveText('Profile and doctor');
    await expect(cabinetPage.cardValues).toContainText([
      record.cardNumber,
      'Group 1',
      record.gender,
      `${record.height} cm`,
      record.phone,
      record.email,
      record.address,
    ]);
    await expect(cabinetPage.writeToDoctorLink).toHaveAttribute(
      'href',
      `mailto:${demo.doctor.email}`,
    );
  });

  test('the sessions page lists every session of the patient', async ({
    cabinetPage,
    patientApi,
  }) => {
    const mine = await patientApi.sessions.mine();
    expect(mine.status).toBe(200);
    const count = sessionsSchema.parse(mine.json).length;
    expect(count).toBeGreaterThan(0);

    await cabinetPage.openSessions();

    await expect(cabinetPage.heading).toHaveText('My sessions');
    await expect(cabinetPage.sessionRows).toHaveCount(count);
  });
});
