import { expect, type Locator, type Page } from '@playwright/test';
import { ConfirmDialog } from './components/ConfirmDialog';

/** Administrator: every patient of the clinic, with their doctor. Read and delete only. */
export class AdminPatientsPage {
  static readonly path = '/admin/patients';

  readonly heading: Locator;
  readonly search: Locator;
  readonly table: Locator;
  readonly rows: Locator;
  readonly deleteItem: Locator;
  readonly confirmDialog: ConfirmDialog;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Patients', level: 1 });
    this.search = page.getByLabel('Search patients');
    this.table = page.getByRole('table', { name: 'Patients' });
    this.rows = this.table.getByRole('row').filter({ has: page.getByRole('cell') });
    this.deleteItem = page.getByRole('menuitem', { name: 'Delete' });
    this.confirmDialog = new ConfirmDialog(page);
  }

  async open(): Promise<void> {
    await this.page.goto(AdminPatientsPage.path);
  }

  /** The table row of one patient, by full name or card number. */
  row(text: string): Locator {
    return this.rows.filter({ hasText: text });
  }

  /** Opens the row menu and chooses Delete, which asks for confirmation. */
  async requestDelete(name: string): Promise<void> {
    await this.page.getByRole('button', { name: `Actions for ${name}`, exact: true }).click();
    await this.deleteItem.click();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/patients$/);
    await expect(this.heading).toBeVisible();
  }
}
