import type { Locator, Page } from '@playwright/test';

/** Shown inside the app frame for an address that no page has. */
export class NotFoundPage {
  readonly heading: Locator;
  readonly homeLink: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'This page flatlined' });
    this.homeLink = page.getByRole('link', { name: 'Back to the home page' });
  }

  async open(path: string): Promise<void> {
    await this.page.goto(path);
  }
}
