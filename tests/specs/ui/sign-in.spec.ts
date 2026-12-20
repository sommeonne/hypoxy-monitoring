import { USER_ROLES } from '@hypoxy/contracts';
import { demo } from '@data/demo';
import { expect, test } from '@ui/fixtures';
import { HOME_PATH } from '@ui/routes';

// These tests are about signing in, so they start signed out (the default).

test.describe('sign-in page', () => {
  test('the sign-in page offers the three demo accounts', async ({ loginPage }) => {
    await loginPage.open();

    await expect(loginPage.demoAccounts).toHaveText(
      demo.accounts.map((account) => new RegExp(`^${account.name}.*${account.description}$`)),
    );
  });

  for (const role of USER_ROLES) {
    const account = demo[role];

    test(`signing in as the demo ${role} opens the ${role}'s home page`, async ({
      page,
      loginPage,
      shell,
    }) => {
      await loginPage.open();
      await loginPage.signInAs(account.name);

      await expect(page).toHaveURL(HOME_PATH[role]);
      await shell.openAccountMenu();
      await expect(shell.accountMenu).toContainText(account.name);
      await expect(shell.accountMenu).toContainText(account.email);
      await expect(shell.accountMenu).toContainText(account.roleLabel);
    });
  }

  test('a signed-out visitor is asked to sign in and then gets the page they asked for', async ({
    page,
    loginPage,
    settingsPage,
  }) => {
    await settingsPage.open('groups');
    await loginPage.expectLoaded();

    await loginPage.signInAs(demo.admin.name);

    await settingsPage.expectLoaded('groups');
    await expect(page).toHaveTitle('Settings · Hypoxy Monitor');
  });
});

test.describe('sign-out', () => {
  test.use({ role: 'doctor' });

  test('signing out returns to the sign-in page and closes the app', async ({
    loginPage,
    patientsPage,
    shell,
  }) => {
    await patientsPage.open();
    await patientsPage.expectLoaded();

    await shell.signOut();
    await loginPage.expectLoaded();

    // The session is gone: a protected page asks to sign in again.
    await patientsPage.open();
    await loginPage.expectLoaded();
  });
});
