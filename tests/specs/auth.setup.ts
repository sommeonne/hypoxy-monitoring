import { USER_ROLES } from '@hypoxy/contracts';
import { expect, test as setup } from '@playwright/test';
import { decodeToken, obtainTokens, saveTokens } from '@api/tokens';

/**
 * Gets one access token per demo role and saves them for the `ui` and `api` projects, so
 * the tests do not sign in once per test (the sign-in routes are rate-limited).
 */
setup('the demo accounts can sign in', async ({ request }) => {
  const tokens = await obtainTokens(request);
  saveTokens(tokens);

  expect(USER_ROLES.map((role) => decodeToken(tokens[role]).role)).toEqual(USER_ROLES);
});
