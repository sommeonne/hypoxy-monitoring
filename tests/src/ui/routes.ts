import { UserRole } from '@hypoxy/contracts';

/** Where each role lands after sign-in (frontend/src/components/layout/nav-config.ts). */
export const HOME_PATH: Record<UserRole, string> = {
  [UserRole.Admin]: '/admin/staff',
  [UserRole.Doctor]: '/patients',
  [UserRole.Patient]: '/me',
};

/** The sidebar links of each role: title and address. */
export const NAVIGATION: Record<UserRole, readonly { title: string; path: string }[]> = {
  [UserRole.Admin]: [
    { title: 'Staff', path: '/admin/staff' },
    { title: 'Patients', path: '/admin/patients' },
    { title: 'Settings', path: '/admin/settings' },
  ],
  [UserRole.Doctor]: [{ title: 'Patients', path: '/patients' }],
  [UserRole.Patient]: [
    { title: 'Overview', path: '/me' },
    { title: 'My sessions', path: '/me/sessions' },
    { title: 'Profile and doctor', path: '/me/profile' },
  ],
};
