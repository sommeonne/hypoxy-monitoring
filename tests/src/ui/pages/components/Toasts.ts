import type { Locator, Page } from '@playwright/test';

/** The short messages that confirm an action. They hide by themselves after a few seconds. */
export class Toasts {
  readonly all: Locator;

  constructor(page: Page) {
    this.all = page.getByRole('status');
  }

  /** The toast with this text. */
  withText(text: string): Locator {
    return this.all.filter({ hasText: text });
  }
}
