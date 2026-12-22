import { expect, type Locator, type Page } from '@playwright/test';
import { BookingsList } from './components/BookingsList';
import { ConfirmDialog } from './components/ConfirmDialog';

/** Patient: their bookings. */
export class MyBookingsPage {
  static readonly path = '/me/bookings';

  readonly heading: Locator;
  readonly upcoming: BookingsList;
  readonly past: BookingsList;
  readonly confirmDialog: ConfirmDialog;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'My bookings', level: 1 });
    this.upcoming = new BookingsList(page.getByRole('table', { name: 'Upcoming' }));
    this.past = new BookingsList(page.getByRole('table', { name: 'Past' }));
    this.confirmDialog = new ConfirmDialog(page);
  }

  async open(): Promise<void> {
    await this.page.goto(MyBookingsPage.path);
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(MyBookingsPage.path);
    await expect(this.heading).toBeVisible();
  }
}
