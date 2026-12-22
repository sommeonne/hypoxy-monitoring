import type { Locator, Page } from '@playwright/test';

/**
 * Patient: the cabinet. Its three pages (overview, sessions, profile and doctor) are small
 * and read only, so one page object holds them.
 */
export class CabinetPage {
  static readonly overviewPath = '/me';
  static readonly sessionsPath = '/me/sessions';
  static readonly profilePath = '/me/profile';

  /** The page title: a greeting on the overview, the page name elsewhere. */
  readonly heading: Locator;
  /** Profile: the values of "Your card", in the order the card shows them. */
  readonly cardValues: Locator;
  /** Profile: the link that writes an email to the patient's doctor. */
  readonly writeToDoctorLink: Locator;
  /** Sessions: one row per session. */
  readonly sessionRows: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
    this.cardValues = page.getByRole('definition');
    this.writeToDoctorLink = page.getByRole('link', { name: 'Write' });
    this.sessionRows = page
      .getByRole('table', { name: 'Sessions' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
  }

  async openOverview(): Promise<void> {
    await this.page.goto(CabinetPage.overviewPath);
  }

  async openSessions(): Promise<void> {
    await this.page.goto(CabinetPage.sessionsPath);
  }

  async openProfile(): Promise<void> {
    await this.page.goto(CabinetPage.profilePath);
  }
}
