import type { UserRole } from '@hypoxy/contracts';
import { test as base } from '@api/fixtures';
import { AdminPatientsPage } from '@ui/pages/AdminPatientsPage';
import { CabinetPage } from '@ui/pages/CabinetPage';
import { AppShell } from '@ui/pages/components/AppShell';
import { Toasts } from '@ui/pages/components/Toasts';
import { LoginPage } from '@ui/pages/LoginPage';
import { NotFoundPage } from '@ui/pages/NotFoundPage';
import { PatientDetailPage } from '@ui/pages/PatientDetailPage';
import { PatientsPage } from '@ui/pages/PatientsPage';
import { SettingsPage } from '@ui/pages/SettingsPage';
import { StaffPage } from '@ui/pages/StaffPage';

/** The app keeps the access token here (frontend/src/lib/auth-store.ts). */
const TOKEN_STORAGE_KEY = 'hypoxy.accessToken';

interface UiOptions {
  /** The demo account a test starts signed in as. `null` starts signed out. */
  role: UserRole | null;
}

interface UiFixtures {
  shell: AppShell;
  toasts: Toasts;
  loginPage: LoginPage;
  staffPage: StaffPage;
  settingsPage: SettingsPage;
  adminPatientsPage: AdminPatientsPage;
  patientsPage: PatientsPage;
  patientDetailPage: PatientDetailPage;
  cabinetPage: CabinetPage;
  notFoundPage: NotFoundPage;
}

/**
 * UI tests also get the API fixtures (`createStaff`, `cleanup`, ...): they set data up
 * through the API and check it through the pages.
 */
export const test = base.extend<UiOptions & UiFixtures>({
  role: [null, { option: true }],

  // The token goes into the browser's storage before the first page loads, so the sign-in
  // page is skipped. Each test has its own browser context, so nothing is shared, and a
  // sign-out in a test stays signed out.
  storageState: async ({ role, tokens, baseURL }, use) => {
    if (role === null || !baseURL) {
      await use(undefined);
      return;
    }
    await use({
      cookies: [],
      origins: [
        {
          origin: new URL(baseURL).origin,
          localStorage: [{ name: TOKEN_STORAGE_KEY, value: tokens[role] }],
        },
      ],
    });
  },

  shell: async ({ page }, use) => {
    await use(new AppShell(page));
  },
  toasts: async ({ page }, use) => {
    await use(new Toasts(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  staffPage: async ({ page }, use) => {
    await use(new StaffPage(page));
  },
  settingsPage: async ({ page }, use) => {
    await use(new SettingsPage(page));
  },
  adminPatientsPage: async ({ page }, use) => {
    await use(new AdminPatientsPage(page));
  },
  patientsPage: async ({ page }, use) => {
    await use(new PatientsPage(page));
  },
  patientDetailPage: async ({ page }, use) => {
    await use(new PatientDetailPage(page));
  },
  cabinetPage: async ({ page }, use) => {
    await use(new CabinetPage(page));
  },
  notFoundPage: async ({ page }, use) => {
    await use(new NotFoundPage(page));
  },
});

export { expect } from '@playwright/test';
