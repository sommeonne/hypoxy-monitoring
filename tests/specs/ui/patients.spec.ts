import { fullName } from '@hypoxy/contracts';
import { demo } from '@data/demo';
import { expect, test } from '@ui/fixtures';

// Only reading: the patient form and the start of a session are being reworked.

test.describe('patients of the doctor', () => {
  test.use({ role: 'doctor' });

  test("a patient opened from the list shows the patient's card", async ({
    page,
    patientsPage,
    patientDetailPage,
    createPatient,
  }) => {
    const patient = await createPatient();
    await patientsPage.open();

    await patientsPage.openPatient(fullName(patient));

    await expect(page).toHaveURL(`/patients/${patient.id}`);
    await expect(patientDetailPage.heading).toHaveText(fullName(patient));
    await expect(patientDetailPage.profileValues).toContainText([
      patient.cardNumber,
      'No group',
      patient.gender,
      `${patient.height} cm`,
      patient.phone,
      patient.email,
      patient.address,
    ]);
  });

  test('searching by card number leaves only the matching patient', async ({
    patientsPage,
    createPatient,
  }) => {
    const patient = await createPatient();
    await patientsPage.open();
    await expect(patientsPage.row(demo.patient.name)).toBeVisible();

    await patientsPage.searchFor(patient.cardNumber);

    await expect(patientsPage.rows).toHaveCount(1);
    await expect(patientsPage.row(fullName(patient))).toBeVisible();
  });

  // DESIGN-02: the search drops the letters of a query and looks for the digits that are
  // left in the phone numbers. A card-like text therefore finds a patient by a part of
  // their phone number. Observed; the page promises only "name, card, email or phone".
  test('a query with letters and digits also matches the digits in a phone number', async ({
    patientsPage,
  }) => {
    await patientsPage.open();
    await expect(patientsPage.row(fullName(demo.otherPatient))).toBeVisible();

    await patientsPage.searchFor(`ZZ-${demo.patient.record.phone.slice(-7)}`);

    await expect(patientsPage.row(demo.patient.name)).toBeVisible();
    await expect(patientsPage.row(fullName(demo.otherPatient))).toHaveCount(0);
  });

  test('a patient that does not exist shows an error, not a card', async ({
    patientDetailPage,
  }) => {
    await patientDetailPage.open('00000000-0000-4000-8000-00000000dead');

    await expect(patientDetailPage.loadError).toContainText('Could not load the patient');
    await expect(patientDetailPage.loadError).toContainText('Patient not found');
  });
});

test.describe('patients of the clinic', () => {
  test.use({ role: 'admin' });

  test("the administrator sees a patient with the name of the patient's doctor", async ({
    adminPatientsPage,
    createPatient,
  }) => {
    const patient = await createPatient();

    await adminPatientsPage.open();

    const row = adminPatientsPage.row(fullName(patient));
    await expect(row).toContainText(patient.cardNumber);
    await expect(row).toContainText(patient.email);
    await expect(row).toContainText(demo.doctor.name);
  });

  test('the administrator deletes a patient after confirming', async ({
    adminPatientsPage,
    toasts,
    createPatient,
  }) => {
    const patient = await createPatient();
    const name = fullName(patient);
    await adminPatientsPage.open();

    await adminPatientsPage.requestDelete(name);
    await expect(adminPatientsPage.confirmDialog.title).toHaveText(`Delete ${name}?`);
    await adminPatientsPage.confirmDialog.confirm('Delete patient');

    await expect(toasts.withText(`${name} deleted`)).toBeVisible();
    await expect(adminPatientsPage.row(name)).toHaveCount(0);
  });
});
