import type { Locator, Page } from '@playwright/test';

/** The frame around every page after sign-in: sidebar navigation and the account menu. */
export class AppShell {
  readonly accountMenuButton: Locator;
  /** The open account menu: name, email, role and the actions. */
  readonly accountMenu: Locator;
  readonly signOutItem: Locator;

  constructor(private readonly page: Page) {
    this.accountMenuButton = page.getByRole('button', { name: 'Account menu' });
    this.accountMenu = page.getByRole('menu');
    this.signOutItem = this.accountMenu.getByRole('menuitem', { name: 'Sign out' });
  }

  /**
   * Opens any address of the app. `/` sends a signed-in user to the home page of their role;
   * a page of another role does the same.
   */
  async open(path = '/'): Promise<void> {
    await this.page.goto(path);
  }

  /** A link of the sidebar navigation, by its exact title. */
  navLink(title: string): Locator {
    return this.page.getByRole('link', { name: title, exact: true });
  }

  async openAccountMenu(): Promise<void> {
    await this.accountMenuButton.click();
  }

  async signOut(): Promise<void> {
    await this.openAccountMenu();
    await this.signOutItem.click();
  }
}
