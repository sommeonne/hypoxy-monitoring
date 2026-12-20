import { expect, test } from '@api/fixtures';
import { patientSchema, patientsSchema } from '@api/schemas/patients';
import { sessionSchema, sessionsSchema } from '@api/schemas/sessions';
import { doctorProfileSchema, usersSchema } from '@api/schemas/users';
import { OTHER_PATIENT_SESSION_ID, demo } from '@data/demo';

const FORBIDDEN = {
  message: 'Your role cannot use this route',
  error: 'Forbidden',
  statusCode: 403,
};

test.describe('routes are closed to the wrong role', () => {
  test('a doctor cannot list staff', async ({ doctorApi }) => {
    const result = await doctorApi.users.list();

    expect(result.status).toBe(403);
    expect(result.json).toEqual(FORBIDDEN);
  });

  test('a patient cannot list patients', async ({ patientApi }) => {
    const result = await patientApi.patients.list();

    expect(result.status).toBe(403);
    expect(result.json).toEqual(FORBIDDEN);
  });

  test('a patient cannot list specializations or groups', async ({ patientApi }) => {
    const specializations = await patientApi.specializations.list();
    const groups = await patientApi.groups.list();

    expect(specializations.status).toBe(403);
    expect(groups.status).toBe(403);
  });

  test('an administrator cannot read session data', async ({ adminApi, doctorApi }) => {
    // The session exists: its doctor reads it.
    const asDoctor = await doctorApi.sessions.get(OTHER_PATIENT_SESSION_ID);
    expect(asDoctor.status).toBe(200);
    expect(sessionSchema.parse(asDoctor.json).id).toBe(OTHER_PATIENT_SESSION_ID);

    const asAdmin = await adminApi.sessions.get(OTHER_PATIENT_SESSION_ID);
    expect(asAdmin.status).toBe(403);
    expect(asAdmin.json).toEqual(FORBIDDEN);
  });
});

test.describe('a patient sees only their own records', () => {
  test('a patient reads their own record', async ({ patientApi }) => {
    const result = await patientApi.patients.me();

    expect(result.status).toBe(200);
    expect(patientSchema.parse(result.json)).toMatchObject({
      id: demo.patient.record.id,
      cardNumber: demo.patient.record.cardNumber,
      email: demo.patient.email,
    });
  });

  test("another patient's record answers 404, as if it did not exist", async ({
    patientApi,
    doctorApi,
  }) => {
    // The record exists: its doctor reads it.
    const asDoctor = await doctorApi.patients.get(demo.otherPatient.id);
    expect(asDoctor.status).toBe(200);

    const asPatient = await patientApi.patients.get(demo.otherPatient.id);
    expect(asPatient.status).toBe(404);
    expect(patientSchema.safeParse(asPatient.json).success).toBe(false);
  });

  test("another patient's sessions answer 404", async ({ patientApi, doctorApi }) => {
    // The sessions exist: their doctor lists them.
    const asDoctor = await doctorApi.sessions.forPatient(demo.otherPatient.id);
    expect(asDoctor.status).toBe(200);
    expect(sessionsSchema.parse(asDoctor.json).map((session) => session.id)).toContain(
      OTHER_PATIENT_SESSION_ID,
    );

    const list = await patientApi.sessions.forPatient(demo.otherPatient.id);
    expect(list.status).toBe(404);
    const one = await patientApi.sessions.get(OTHER_PATIENT_SESSION_ID);
    expect(one.status).toBe(404);
  });

  test('a patient lists only their own sessions', async ({ patientApi }) => {
    const result = await patientApi.sessions.mine();

    expect(result.status).toBe(200);
    const sessions = sessionsSchema.parse(result.json);
    expect(sessions.length).toBeGreaterThan(0);
    expect(new Set(sessions.map((session) => session.patientId))).toEqual(
      new Set([demo.patient.record.id]),
    );
  });

  test("a patient reads their own doctor's profile and no other doctor's", async ({
    patientApi,
    createStaff,
  }) => {
    const otherDoctor = await createStaff();

    const own = await patientApi.users.doctorProfile(demo.doctor.id);
    expect(own.status).toBe(200);
    expect(doctorProfileSchema.parse(own.json)).toEqual({
      id: demo.doctor.id,
      firstName: demo.doctor.firstName,
      lastName: demo.doctor.lastName,
      email: demo.doctor.email,
      specialization: demo.doctor.specialization,
    });

    const other = await patientApi.users.doctorProfile(otherDoctor.id);
    expect(other.status).toBe(404);
    expect(doctorProfileSchema.safeParse(other.json).success).toBe(false);
  });
});

test.describe('patients by role', () => {
  test("a new patient is in the doctor's list and in the administrator's list, and closed to another patient", async ({
    adminApi,
    doctorApi,
    patientApi,
    createPatient,
  }) => {
    const created = await createPatient();
    expect(created.doctorId).toBe(demo.doctor.id);

    const forDoctor = await doctorApi.patients.list({ cardNumber: created.cardNumber });
    expect(forDoctor.status).toBe(200);
    expect(patientsSchema.parse(forDoctor.json).map((patient) => patient.id)).toEqual([created.id]);

    const forAdmin = await adminApi.patients.get(created.id);
    expect(forAdmin.status).toBe(200);
    expect(patientSchema.parse(forAdmin.json).cardNumber).toBe(created.cardNumber);

    const forOtherPatient = await patientApi.patients.get(created.id);
    expect(forOtherPatient.status).toBe(404);
  });

  test('the staff list holds doctors and administrators, never patient accounts', async ({
    adminApi,
  }) => {
    const result = await adminApi.users.list();

    expect(result.status).toBe(200);
    const staff = usersSchema.parse(result.json);
    expect(staff.map((user) => user.id)).toEqual(
      expect.arrayContaining([demo.admin.id, demo.doctor.id]),
    );
    expect(staff.map((user) => user.id)).not.toContain(demo.patient.id);
  });
});
