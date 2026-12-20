import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Doctor: their own patients. Only reading is covered: the "Add patient" form is being
 * reworked into a wizard.
 */
export class PatientsPage {
  static readonly path = '/patients';

  readonly heading: Locator;
  readonly search: Locator;
  readonly table: Locator;
  readonly rows: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Patients', level: 1 });
    this.search = page.getByLabel('Search patients');
    this.table = page.getByRole('table', { name: 'Patients' });
    this.rows = this.table.getByRole('row').filter({ has: page.getByRole('cell') });
  }

  async open(): Promise<void> {
    await this.page.goto(PatientsPage.path);
  }

  /** The table row of one patient, by full name or card number. */
  row(text: string): Locator {
    return this.rows.filter({ hasText: text });
  }

  async searchFor(text: string): Promise<void> {
    await this.search.fill(text);
  }

  async openPatient(name: string): Promise<void> {
    await this.row(name).click();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/patients(\?.*)?$/);
    await expect(this.heading).toBeVisible();
  }
}
