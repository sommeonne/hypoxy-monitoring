import { uniqueSpecializationName } from '@data/catalog';
import { demo } from '@data/demo';
import { expect, test } from '@ui/fixtures';

test.use({ role: 'admin' });

test.describe('settings: sub-tabs', () => {
  test('the settings address without a section shows the specializations', async ({
    settingsPage,
  }) => {
    await settingsPage.open();

    await settingsPage.expectLoaded();
    await expect(settingsPage.specializationsTab).toHaveAttribute('aria-selected', 'true');
    await expect(settingsPage.specializations.item(demo.doctor.specialization)).toBeVisible();
  });

  test('choosing the patient groups tab changes the address and shows the groups', async ({
    settingsPage,
  }) => {
    await settingsPage.open('specializations');
    await settingsPage.groupsTab.click();

    await settingsPage.expectLoaded('groups');
    await expect(settingsPage.groups.item('Group 1')).toBeVisible();
  });

  test('an unknown section opens the specializations', async ({ settingsPage }) => {
    await settingsPage.open('no-such-section');

    await settingsPage.expectLoaded('specializations');
  });
});

test.describe('settings: specializations', () => {
  test('a new specialization appears in the list', async ({ settingsPage, toasts, cleanup }) => {
    const name = uniqueSpecializationName();
    cleanup.specializationNamed(name);
    await settingsPage.open('specializations');

    await settingsPage.specializations.add(name);

    await expect(toasts.withText('Specialization added')).toBeVisible();
    await expect(settingsPage.specializations.item(name)).toBeVisible();
    await expect(settingsPage.specializations.input).toHaveValue('');
  });

  test('a name that already exists is refused with a message', async ({
    settingsPage,
    createSpecialization,
  }) => {
    const existing = await createSpecialization();
    await settingsPage.open('specializations');
    await expect(settingsPage.specializations.item(existing.name)).toBeVisible();

    await settingsPage.specializations.add(existing.name.toUpperCase());

    await expect(settingsPage.specializations.input).toHaveAccessibleDescription(
      'This specialization already exists',
    );
    await expect(settingsPage.specializations.item(existing.name.toUpperCase())).toHaveCount(0);
  });

  test('a specialization is deleted after the administrator confirms', async ({
    settingsPage,
    toasts,
    createSpecialization,
  }) => {
    const specialization = await createSpecialization();
    await settingsPage.open('specializations');

    await settingsPage.specializations.requestDelete(specialization.name);
    await expect(settingsPage.confirmDialog.title).toHaveText(`Delete ${specialization.name}?`);
    await settingsPage.confirmDialog.confirm('Delete');

    await expect(toasts.withText('Specialization deleted')).toBeVisible();
    await expect(settingsPage.specializations.item(specialization.name)).toHaveCount(0);
  });

  test('a specialization stays when the administrator cancels the deletion', async ({
    settingsPage,
    createSpecialization,
  }) => {
    const specialization = await createSpecialization();
    await settingsPage.open('specializations');

    await settingsPage.specializations.requestDelete(specialization.name);
    await settingsPage.confirmDialog.cancel();

    await expect(settingsPage.confirmDialog.root).toBeHidden();
    await expect(settingsPage.specializations.item(specialization.name)).toBeVisible();
  });
});

test.describe('settings: patient groups', () => {
  test('a new group appears in the list', async ({ settingsPage, toasts, freeGroupNumber }) => {
    const number = await freeGroupNumber();
    await settingsPage.open('groups');

    await settingsPage.groups.add(String(number));

    await expect(toasts.withText('Group added')).toBeVisible();
    await expect(settingsPage.groups.item(`Group ${number}`)).toBeVisible();
  });

  test('a group number outside 1 to 999 is refused with a message', async ({ settingsPage }) => {
    await settingsPage.open('groups');
    await expect(settingsPage.groups.item('Group 1')).toBeVisible();

    await settingsPage.groups.add('1000');

    await expect(settingsPage.groups.input).toHaveAccessibleDescription(
      'Enter a whole number from 1 to 999',
    );
    await expect(settingsPage.groups.item('Group 1000')).toHaveCount(0);
  });

  test('a group is deleted after the administrator confirms', async ({
    settingsPage,
    toasts,
    createGroup,
  }) => {
    const group = await createGroup();
    const label = `Group ${group.number}`;
    await settingsPage.open('groups');

    await settingsPage.groups.requestDelete(label);
    await expect(settingsPage.confirmDialog.title).toHaveText(`Delete ${label}?`);
    await settingsPage.confirmDialog.confirm('Delete');

    await expect(toasts.withText('Group deleted')).toBeVisible();
    await expect(settingsPage.groups.item(label)).toHaveCount(0);
  });
});
