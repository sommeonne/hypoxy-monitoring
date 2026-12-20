import type { Locator, Page } from '@playwright/test';

/** Doctor: one patient's card and sessions. Only reading is covered. */
export class PatientDetailPage {
  /** The patient's full name. */
  readonly heading: Locator;
  /** The values of the profile card, in the order the card shows them. */
  readonly profileValues: Locator;
  readonly sessionsTable: Locator;
  /** Shown when the patient does not exist or belongs to another doctor. */
  readonly loadError: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
    this.profileValues = page.getByRole('definition');
    this.sessionsTable = page.getByRole('table', { name: 'Sessions' });
    this.loadError = page.getByRole('alert');
  }

  async open(patientId: string): Promise<void> {
    await this.page.goto(`/patients/${patientId}`);
  }
}
