import { expect, test } from '@api/fixtures';
import { errorMessage } from '@api/schemas/common';
import { groupSchema, groupsSchema } from '@api/schemas/patients';
import { specializationSchema, specializationsSchema, userSchema } from '@api/schemas/users';
import { uniqueSpecializationName } from '@data/catalog';

test.describe('specializations', () => {
  test('a specialization can be added, is listed, and is gone after it is deleted', async ({
    adminApi,
    cleanup,
  }) => {
    const name = uniqueSpecializationName();

    const created = await adminApi.specializations.create({ name });
    cleanup.specialization(created);
    expect(created.status).toBe(201);
    const specialization = specializationSchema.parse(created.json);
    expect(specialization.name).toBe(name);

    const listed = await adminApi.specializations.list();
    expect(listed.status).toBe(200);
    expect(specializationsSchema.parse(listed.json)).toContainEqual(specialization);

    const removed = await adminApi.specializations.remove(specialization.id);
    expect(removed.status).toBe(204);

    const after = await adminApi.specializations.list();
    expect(specializationsSchema.parse(after.json).map((item) => item.id)).not.toContain(
      specialization.id,
    );
  });

  test('a name that differs only in letter case is refused as a duplicate', async ({
    adminApi,
    cleanup,
    createSpecialization,
  }) => {
    const existing = await createSpecialization();

    const duplicate = await adminApi.specializations.create({ name: existing.name.toUpperCase() });
    cleanup.specialization(duplicate); // deletes it if the server ever accepts the request

    expect(duplicate.status).toBe(409);
    expect(errorMessage(duplicate.json)).toBe(
      `Specialization "${existing.name.toUpperCase()}" already exists`,
    );
  });

  // The page refuses an empty name with "Enter a name" and the API declares the name
  // as not empty.
  // BUG-01: a name of spaces only is accepted (201) and stored as an empty name.
  test.fail(
    'a specialization name of spaces only is refused',
    { tag: '@known-bug', annotation: { type: 'issue', description: 'BUG-01' } },
    async ({ adminApi, cleanup }) => {
      const result = await adminApi.specializations.create({ name: '   ' });
      cleanup.specialization(result); // the server accepts the request today

      expect(result.status).toBe(400);
      expect(specializationSchema.safeParse(result.json).success).toBe(false);
    },
  );

  test('a doctor reads the specializations and cannot add one', async ({
    adminApi,
    doctorApi,
    cleanup,
  }) => {
    const name = uniqueSpecializationName();

    const listed = await doctorApi.specializations.list();
    expect(listed.status).toBe(200);
    specializationsSchema.parse(listed.json);

    const refused = await doctorApi.specializations.create({ name });
    cleanup.specialization(refused); // deletes it if the server ever accepts the request
    expect(refused.status).toBe(403);

    const after = await adminApi.specializations.list();
    expect(specializationsSchema.parse(after.json).map((item) => item.name)).not.toContain(name);
  });

  test('deleting a specialization keeps its doctors and clears their label', async ({
    adminApi,
    createSpecialization,
    createStaff,
  }) => {
    const specialization = await createSpecialization();
    const doctor = await createStaff({ specializationId: specialization.id });
    expect(doctor.specialization?.id).toBe(specialization.id);

    const removed = await adminApi.specializations.remove(specialization.id);
    expect(removed.status).toBe(204);

    const updated = await adminApi.users.update(doctor.id, { firstName: doctor.firstName });
    expect(updated.status).toBe(200);
    expect(userSchema.parse(updated.json)).toMatchObject({ id: doctor.id, specialization: null });
  });
});

test.describe('patient groups', () => {
  test('a group can be added, is listed, and is gone after it is deleted', async ({
    adminApi,
    cleanup,
    freeGroupNumber,
  }) => {
    const number = await freeGroupNumber();

    const created = await adminApi.groups.create({ number });
    cleanup.group(created);
    expect(created.status).toBe(201);
    const group = groupSchema.parse(created.json);
    expect(group.number).toBe(number);

    const listed = await adminApi.groups.list();
    expect(groupsSchema.parse(listed.json)).toContainEqual(group);

    const removed = await adminApi.groups.remove(group.id);
    expect(removed.status).toBe(204);

    const after = await adminApi.groups.list();
    expect(groupsSchema.parse(after.json).map((item) => item.id)).not.toContain(group.id);
  });

  test('a group number that is already used is refused', async ({
    adminApi,
    cleanup,
    createGroup,
  }) => {
    const existing = await createGroup();

    const duplicate = await adminApi.groups.create({ number: existing.number });
    cleanup.group(duplicate); // deletes it if the server ever accepts the request

    expect(duplicate.status).toBe(409);
    expect(errorMessage(duplicate.json)).toBe(`Group ${existing.number} already exists`);
  });

  for (const number of [0, 1000, 1.5]) {
    test(`group number ${number} is refused: numbers are whole, from 1 to 999`, async ({
      adminApi,
      cleanup,
    }) => {
      const result = await adminApi.groups.create({ number });
      cleanup.group(result); // deletes it if the server ever accepts the request

      expect(result.status).toBe(400);
      expect(groupSchema.safeParse(result.json).success).toBe(false);
    });
  }
});
