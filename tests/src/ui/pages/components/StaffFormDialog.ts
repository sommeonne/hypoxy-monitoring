import type { Locator, Page } from '@playwright/test';

export interface StaffFormValues {
  firstName: string;
  lastName: string;
  email: string;
}

/** The "Add staff member" dialog. A new staff member is a doctor unless the role is changed. */
export class StaffFormDialog {
  readonly root: Locator;
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly email: Locator;
  readonly submitButton: Locator;
  /** The server's refusal, for example a taken email. */
  readonly error: Locator;

  constructor(page: Page) {
    this.root = page.getByRole('dialog', { name: 'Add staff member' });
    this.firstName = this.root.getByLabel('First name');
    this.lastName = this.root.getByLabel('Last name');
    this.email = this.root.getByLabel('Email');
    this.submitButton = this.root.getByRole('button', { name: 'Add', exact: true });
    this.error = this.root.getByRole('alert');
  }

  async fill(values: StaffFormValues): Promise<void> {
    await this.firstName.fill(values.firstName);
    await this.lastName.fill(values.lastName);
    await this.email.fill(values.email);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }
}
