import { expect, type Locator, type Page } from '@playwright/test';
import { ConfirmDialog } from './components/ConfirmDialog';
import { StaffFormDialog } from './components/StaffFormDialog';

/** Administrator: doctors and administrators who can sign in. */
export class StaffPage {
  static readonly path = '/admin/staff';

  readonly heading: Locator;
  readonly addButton: Locator;
  readonly search: Locator;
  readonly table: Locator;
  /** The rows with people, without the header row. */
  readonly rows: Locator;
  readonly deleteItem: Locator;
  readonly form: StaffFormDialog;
  readonly confirmDialog: ConfirmDialog;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Staff', level: 1 });
    this.addButton = page.getByRole('button', { name: 'Add staff member' });
    this.search = page.getByLabel('Search staff');
    this.table = page.getByRole('table', { name: 'Staff' });
    this.rows = this.table.getByRole('row').filter({ has: page.getByRole('cell') });
    this.deleteItem = page.getByRole('menuitem', { name: 'Delete' });
    this.form = new StaffFormDialog(page);
    this.confirmDialog = new ConfirmDialog(page);
  }

  async open(): Promise<void> {
    await this.page.goto(StaffPage.path);
  }

  /** The table row of one person, by full name. */
  row(name: string): Locator {
    return this.rows.filter({ hasText: name });
  }

  async openAddForm(): Promise<void> {
    await this.addButton.click();
  }

  /** Opens the row menu of one person (Edit, Delete). */
  async openActions(name: string): Promise<void> {
    await this.page.getByRole('button', { name: `Actions for ${name}`, exact: true }).click();
  }

  /** Opens the row menu and chooses Delete, which asks for confirmation. */
  async requestDelete(name: string): Promise<void> {
    await this.openActions(name);
    await this.deleteItem.click();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/staff$/);
    await expect(this.heading).toBeVisible();
  }
}
