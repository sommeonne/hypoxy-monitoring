import { fullName } from '@hypoxy/contracts';
import { demo } from '@data/demo';
import { buildStaff } from '@data/staff';
import { expect, test } from '@ui/fixtures';

test.use({ role: 'admin' });

test.describe('staff', () => {
  test('a doctor is listed with their email, role and specialization', async ({
    staffPage,
    createSpecialization,
    createStaff,
  }) => {
    const specialization = await createSpecialization();
    const doctor = await createStaff({ specializationId: specialization.id });

    await staffPage.open();

    const row = staffPage.row(fullName(doctor));
    await expect(row).toContainText(doctor.email);
    await expect(row).toContainText('Doctor');
    await expect(row).toContainText(specialization.name);
  });

  test('searching by email leaves only the matching person', async ({ staffPage, createStaff }) => {
    const doctor = await createStaff();
    await staffPage.open();
    await expect(staffPage.row(demo.doctor.name)).toBeVisible();

    await staffPage.search.fill(doctor.email);

    await expect(staffPage.rows).toHaveCount(1);
    await expect(staffPage.row(fullName(doctor))).toBeVisible();
  });

  test('a staff member added through the form appears in the list', async ({
    staffPage,
    toasts,
    cleanup,
  }) => {
    const { firstName, lastName, email } = buildStaff();
    cleanup.staffWithEmail(email);
    await staffPage.open();

    await staffPage.openAddForm();
    await staffPage.form.fill({ firstName, lastName, email });
    await staffPage.form.submit();

    await expect(toasts.withText(`${firstName} ${lastName} can now sign in`)).toBeVisible();
    await expect(staffPage.form.root).toBeHidden();
    const row = staffPage.row(`${firstName} ${lastName}`);
    await expect(row).toContainText(email);
    await expect(row).toContainText('Doctor');
  });

  test('an email that is already used is refused and the form stays open', async ({
    staffPage,
  }) => {
    const { firstName, lastName } = buildStaff();
    await staffPage.open();

    await staffPage.openAddForm();
    await staffPage.form.fill({ firstName, lastName, email: demo.doctor.email });
    await staffPage.form.submit();

    await expect(staffPage.form.error).toHaveText(
      `The email ${demo.doctor.email} already belongs to another staff member`,
    );
    await expect(staffPage.form.root).toBeVisible();
    await expect(staffPage.row(`${firstName} ${lastName}`)).toHaveCount(0);
  });

  test('a staff member is removed after the administrator confirms', async ({
    staffPage,
    toasts,
    createStaff,
  }) => {
    const doctor = await createStaff();
    const name = fullName(doctor);
    await staffPage.open();

    await staffPage.requestDelete(name);
    await expect(staffPage.confirmDialog.title).toHaveText(`Remove ${name}?`);
    await staffPage.confirmDialog.confirm('Remove');

    await expect(toasts.withText(`${name} removed`)).toBeVisible();
    await expect(staffPage.row(name)).toHaveCount(0);
  });

  test('the administrator cannot delete their own account', async ({ staffPage }) => {
    await staffPage.open();

    await staffPage.openActions(demo.admin.name);

    await expect(staffPage.deleteItem).toBeDisabled();
  });
});
