import { USER_ROLES, UserRole } from '@hypoxy/contracts';
import { expect, test } from '@ui/fixtures';
import { HOME_PATH, NAVIGATION } from '@ui/routes';

for (const role of USER_ROLES) {
  test.describe(`navigation of the ${role}`, () => {
    test.use({ role });

    const own = NAVIGATION[role];
    const foreign = USER_ROLES.filter((other) => other !== role)
      .flatMap((other) => NAVIGATION[other])
      .filter((link) => !own.some((mine) => mine.title === link.title));

    test(`the ${role} sees the links of their own role and no others`, async ({ shell }) => {
      await shell.open();

      for (const link of own) {
        await expect(shell.navLink(link.title)).toHaveAttribute('href', link.path);
      }
      for (const link of foreign) {
        await expect(shell.navLink(link.title)).toHaveCount(0);
      }
    });
  });
}

test.describe('pages of another role', () => {
  const attempts = [
    { role: UserRole.Doctor, path: '/admin/staff' },
    { role: UserRole.Patient, path: '/patients' },
    { role: UserRole.Patient, path: '/admin/settings/groups' },
    { role: UserRole.Admin, path: '/me' },
  ];

  for (const { role, path } of attempts) {
    test.describe(() => {
      test.use({ role });

      test(`the ${role} who opens ${path} is sent to their own home page`, async ({
        page,
        shell,
      }) => {
        await shell.open(path);

        await expect(page).toHaveURL(HOME_PATH[role]);
      });
    });
  }
});

test.describe('unknown address', () => {
  test.use({ role: 'admin' });

  test('an address that no page has shows the not-found page with a way home', async ({
    page,
    notFoundPage,
    staffPage,
  }) => {
    await notFoundPage.open('/no-such-page');
    await expect(notFoundPage.heading).toBeVisible();
    await expect(page).toHaveTitle('Page not found · Hypoxy Monitor');

    await notFoundPage.homeLink.click();
    await staffPage.expectLoaded();
  });
});
