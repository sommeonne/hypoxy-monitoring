import { Role, USER_ROLES } from '@hypoxy/contracts';
import { expect, test } from '@api/fixtures';
import { authConfigSchema, tokenSchema } from '@api/schemas/auth';
import { errorMessage } from '@api/schemas/common';
import { userSchema } from '@api/schemas/users';
import { decodeToken } from '@api/tokens';
import { demo } from '@data/demo';

test.describe('sign-in', () => {
  test('the sign-in configuration lists the three demo accounts', async ({ anonymousApi }) => {
    const result = await anonymousApi.auth.config();

    expect(result.status).toBe(200);
    const config = authConfigSchema.parse(result.json);
    expect(config.demoEnabled).toBe(true);
    expect(config.demoAccounts).toEqual(demo.accounts);
  });

  for (const role of USER_ROLES) {
    test(`demo sign-in as ${role} returns a token for the seeded ${role} account`, async ({
      anonymousApi,
      apiAs,
    }) => {
      const signedIn = await anonymousApi.auth.demoLogin(role);

      expect(signedIn.status).toBe(200);
      const { accessToken } = tokenSchema.parse(signedIn.json);
      expect(decodeToken(accessToken)).toMatchObject({
        sub: demo[role].id,
        role,
        email: demo[role].email,
      });

      // The gateway accepts the token and the account behind it is the seeded one.
      const me = await apiAs({ token: accessToken }).users.me();
      expect(me.status).toBe(200);
      expect(userSchema.parse(me.json)).toMatchObject({ id: demo[role].id, role });
    });
  }

  test('demo sign-in refuses the internal service role', async ({ anonymousApi }) => {
    const result = await anonymousApi.auth.demoLogin(Role.Service);

    expect(result.status).toBe(400);
    expect(tokenSchema.safeParse(result.json).success).toBe(false);
    expect(errorMessage(result.json)).toContain('role must be one of');
  });

  test('a sign-in code that was never issued is refused', async ({ anonymousApi }) => {
    const result = await anonymousApi.auth.exchange('0'.repeat(64));

    expect(result.status).toBe(401);
    expect(tokenSchema.safeParse(result.json).success).toBe(false);
  });
});
