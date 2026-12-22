import { fullName } from '@hypoxy/contracts';
import { demo } from '@data/demo';
import { expect, test } from '@ui/fixtures';

// Only reading. The patient form wizard and the start of a session are not covered yet.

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

  // The phone is matched by its digits, and only for a query without letters.
  // Was DESIGN-02: a card-like text also found patients by a part of their phone number.
  test('a query with letters does not match the digits of a phone number', async ({
    patientsPage,
  }) => {
    const phoneDigits = demo.patient.record.phone.slice(-7);
    await patientsPage.open();
    await expect(patientsPage.row(demo.patient.name)).toBeVisible();

    await patientsPage.searchFor(phoneDigits);
    await expect(patientsPage.row(demo.patient.name)).toBeVisible();
    await expect(patientsPage.row(fullName(demo.otherPatient))).toHaveCount(0);

    await patientsPage.searchFor(`ZZ-${phoneDigits}`);
    await expect(patientsPage.row(demo.patient.name)).toHaveCount(0);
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
