import { UserRole } from '@hypoxy/contracts';
import { expect, test } from '@api/fixtures';
import { errorMessage } from '@api/schemas/common';
import { userSchema, usersSchema } from '@api/schemas/users';
import { demo } from '@data/demo';
import { buildStaff } from '@data/staff';

test.describe('staff management', () => {
  test('an administrator adds a doctor with a specialization and the doctor is listed', async ({
    adminApi,
    cleanup,
    createSpecialization,
  }) => {
    const specialization = await createSpecialization();
    const input = buildStaff({ specializationId: specialization.id });

    const created = await adminApi.users.create(input);
    cleanup.staff(created);

    expect(created.status).toBe(201);
    const doctor = userSchema.parse(created.json);
    expect(doctor).toMatchObject({
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      role: UserRole.Doctor,
      specialization: { id: specialization.id, name: specialization.name },
      patientId: null,
    });

    const doctors = await adminApi.users.list(UserRole.Doctor);
    expect(doctors.status).toBe(200);
    expect(usersSchema.parse(doctors.json)).toContainEqual(doctor);
  });

  test('an email that a staff member already has is refused', async ({
    adminApi,
    cleanup,
    createStaff,
  }) => {
    const existing = await createStaff();

    const duplicate = await adminApi.users.create(buildStaff({ email: existing.email }));
    cleanup.staff(duplicate); // deletes the account if the server ever accepts the request

    expect(duplicate.status).toBe(409);
    expect(errorMessage(duplicate.json)).toBe(
      `The email ${existing.email} already belongs to another staff member`,
    );
  });

  test('an administrator cannot delete their own account', async ({ adminApi }) => {
    const removed = await adminApi.users.remove(demo.admin.id);

    expect(removed.status).toBe(400);
    expect(errorMessage(removed.json)).toBe('You cannot delete your own account');

    const me = await adminApi.users.me();
    expect(me.status).toBe(200);
  });

  test('a doctor cannot add staff', async ({ adminApi, doctorApi, cleanup }) => {
    const input = buildStaff();

    const refused = await doctorApi.users.create(input);
    cleanup.staff(refused); // deletes the account if the server ever accepts the request

    expect(refused.status).toBe(403);
    const staff = await adminApi.users.list();
    expect(usersSchema.parse(staff.json).map((user) => user.email)).not.toContain(input.email);
  });

  test('deleting a staff member removes them from the list', async ({ adminApi, createStaff }) => {
    const doctor = await createStaff();

    const removed = await adminApi.users.remove(doctor.id);

    expect(removed.status).toBe(204);
    const staff = await adminApi.users.list();
    expect(usersSchema.parse(staff.json).map((user) => user.id)).not.toContain(doctor.id);
  });
});
