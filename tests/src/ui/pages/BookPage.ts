import { expect, type Locator, type Page } from '@playwright/test';

/** Patient: chooses a free time of their doctor. */
export class BookPage {
  static readonly path = '/me/bookings/new';

  readonly heading: Locator;
  readonly days: Locator;
  /** What the patient is about to book: time, length and price. */
  readonly summary: Locator;
  readonly bookButton: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Book a session', level: 1 });
    this.days = page.getByRole('group', { name: 'Days' });
    this.summary = page.getByRole('region', { name: 'Your booking' });
    this.bookButton = page.getByRole('button', { name: 'Book this time' });
    this.error = page.getByRole('alert');
  }

  async open(): Promise<void> {
    await this.page.goto(BookPage.path);
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(BookPage.path);
    await expect(this.heading).toBeVisible();
  }

  /** A time of a day, for example `Tue 29 Dec` and `10:00`. The day must be chosen. */
  time(day: string, time: string): Locator {
    return this.page
      .getByRole('group', { name: `Times on ${day}` })
      .getByRole('button', { name: time });
  }

  async choose(day: string, time: string): Promise<void> {
    await this.days.getByRole('button', { name: day }).click();
    await this.time(day, time).click();
  }
}
