import { IDENTITY_HEADERS, UserRole } from '@hypoxy/contracts';
import { expect, test } from '@api/fixtures';
import { userSchema, usersSchema } from '@api/schemas/users';
import { withClaims } from '@api/tokens';
import { demo } from '@data/demo';

/** The identity headers of the demo administrator, as only the gateway may set them. */
const adminIdentityHeaders = {
  [IDENTITY_HEADERS.userId]: demo.admin.id,
  [IDENTITY_HEADERS.role]: UserRole.Admin,
};

test.describe('the gateway decides who the caller is', () => {
  test('a request without a token is refused', async ({ anonymousApi }) => {
    const result = await anonymousApi.users.me();

    expect(result.status).toBe(401);
    expect(userSchema.safeParse(result.json).success).toBe(false);
  });

  test('identity headers without a token do not sign anyone in', async ({ apiAs }) => {
    const result = await apiAs({ headers: adminIdentityHeaders }).users.list();

    expect(result.status).toBe(401);
    expect(usersSchema.safeParse(result.json).success).toBe(false);
  });

  test('identity headers sent with a doctor token do not change the caller', async ({
    apiAs,
    tokens,
  }) => {
    const forged = apiAs({ token: tokens.doctor, headers: adminIdentityHeaders });

    // An administrator route stays closed...
    const staff = await forged.users.list();
    expect(staff.status).toBe(403);

    // ...and the caller is still the doctor from the token.
    const me = await forged.users.me();
    expect(me.status).toBe(200);
    expect(userSchema.parse(me.json)).toMatchObject({ id: demo.doctor.id, role: UserRole.Doctor });
  });

  test('a token whose role was changed after signing is refused', async ({ apiAs, tokens }) => {
    const tampered = withClaims(tokens.doctor, { role: UserRole.Admin });

    const result = await apiAs({ token: tampered }).users.list();

    expect(result.status).toBe(401);
    expect(usersSchema.safeParse(result.json).success).toBe(false);
  });
});

test.describe('service-to-service routes stay closed', () => {
  // patient-service serves `/internal/patients/{id}` to the other services. The gateway must
  // refuse any path with an `internal` segment, also when a letter is percent-encoded.
  const internalPaths = [
    `/internal/patients/${demo.patient.record.id}`,
    `/patients/internal/patients/${demo.patient.record.id}`,
    `/patients/%69nternal/patients/${demo.patient.record.id}`,
  ];

  for (const path of internalPaths) {
    test(`an administrator gets 404 for /api${path}`, async ({ adminApi }) => {
      const result = await adminApi.gateway.get(path);

      expect(result.status).toBe(404);
      expect(result.json).toEqual({ statusCode: 404, message: 'Not found' });
    });
  }
});
