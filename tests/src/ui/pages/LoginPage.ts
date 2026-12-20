import { expect, type Locator, type Page } from '@playwright/test';

export class LoginPage {
  static readonly path = '/login';

  /** One button per demo account. Present only when the server runs in demo mode. */
  readonly demoAccounts: Locator;

  constructor(private readonly page: Page) {
    this.demoAccounts = page.getByRole('main').getByRole('listitem').getByRole('button');
  }

  async open(): Promise<void> {
    await this.page.goto(LoginPage.path);
  }

  /** The sign-in button of a demo account, by the person's name. */
  demoAccount(name: string): Locator {
    return this.demoAccounts.filter({ hasText: name });
  }

  async signInAs(name: string): Promise<void> {
    await this.demoAccount(name).click();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/login$/);
    await expect(this.page).toHaveTitle('Sign in · Hypoxy Monitor');
  }
}
