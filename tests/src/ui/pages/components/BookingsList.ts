import type { Locator } from '@playwright/test';

/** A table of bookings. The patient, the doctor and the administrator see the same one. */
export class BookingsList {
  constructor(private readonly root: Locator) {}

  /** The booking at this time, for example `Tue 29 Dec, 10:00`. */
  at(time: string): Locator {
    return this.root.getByRole('row').filter({ hasText: time });
  }

  async requestCancel(time: string): Promise<void> {
    await this.at(time)
      .getByRole('button', { name: `Cancel ${time}` })
      .click();
  }

  async requestStart(time: string): Promise<void> {
    await this.at(time).getByRole('button', { name: 'Start session' }).click();
  }
}
