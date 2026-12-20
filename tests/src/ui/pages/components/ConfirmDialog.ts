import type { Locator, Page } from '@playwright/test';

/** The dialog that asks before something is deleted. */
export class ConfirmDialog {
  readonly root: Locator;
  readonly title: Locator;

  constructor(page: Page) {
    this.root = page.getByRole('alertdialog');
    this.title = this.root.getByRole('heading');
  }

  /** Presses the confirming button, for example `Delete` or `Remove`. */
  async confirm(label: string): Promise<void> {
    await this.root.getByRole('button', { name: label, exact: true }).click();
  }

  async cancel(): Promise<void> {
    await this.root.getByRole('button', { name: 'Cancel', exact: true }).click();
  }
}
