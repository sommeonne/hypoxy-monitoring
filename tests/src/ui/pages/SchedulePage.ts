import { expect, type Locator, type Page } from '@playwright/test';
import { BookingsList } from './components/BookingsList';

/** Doctor: upcoming bookings, working hours and blocked days. */
export class SchedulePage {
  static readonly path = '/schedule';

  readonly heading: Locator;
  readonly upcoming: BookingsList;
  readonly saveHoursButton: Locator;
  /** The dialog with the settings of the session to start. */
  readonly startDialog: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Schedule', level: 1 });
    this.upcoming = new BookingsList(page.getByRole('table', { name: 'Upcoming bookings' }));
    this.saveHoursButton = page.getByRole('button', { name: 'Save hours' });
    this.startDialog = page.getByRole('dialog', { name: 'Start a session' });
  }

  async open(): Promise<void> {
    await this.page.goto(SchedulePage.path);
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(SchedulePage.path);
    await expect(this.heading).toBeVisible();
  }

  /** The switch of a working day, for example `Sunday`. */
  workingDay(weekday: string): Locator {
    return this.page.getByRole('checkbox', { name: weekday });
  }

  from(weekday: string): Locator {
    return this.page.getByLabel(`${weekday} from`);
  }

  to(weekday: string): Locator {
    return this.page.getByLabel(`${weekday} to`);
  }

  /** Starts the session with the settings the dialog offers. */
  async confirmStart(): Promise<void> {
    await this.startDialog.getByRole('button', { name: 'Start session' }).click();
  }
}
