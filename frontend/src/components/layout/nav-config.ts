import {
  Calendar03Icon,
  CalendarCheckIn01Icon,
  DashboardSquare01Icon,
  Settings02Icon,
  Stethoscope02Icon,
  UserAccountIcon,
  UserGroupIcon,
  UserMultiple02Icon,
} from '@hugeicons/core-free-icons';
import type { HugeiconsIcon } from '@hugeicons/react';
import { UserRole } from '@hypoxy/contracts';
import type { ComponentProps } from 'react';

export type NavIcon = ComponentProps<typeof HugeiconsIcon>['icon'];

export interface NavItem {
  id: string;
  title: string;
  href: string;
  icon: NavIcon;
  /** Match the exact path only (for index pages that are prefixes of others). */
  end?: boolean;
}

export const NAV_BY_ROLE: Record<UserRole, { label: string; items: NavItem[] }> = {
  [UserRole.Admin]: {
    label: 'Administration',
    items: [
      { id: 'staff', title: 'Staff', href: '/admin/staff', icon: Stethoscope02Icon },
      { id: 'patients', title: 'Patients', href: '/admin/patients', icon: UserGroupIcon },
      {
        id: 'bookings',
        title: 'Bookings',
        href: '/admin/bookings',
        icon: CalendarCheckIn01Icon,
      },
      { id: 'settings', title: 'Settings', href: '/admin/settings', icon: Settings02Icon },
    ],
  },
  [UserRole.Doctor]: {
    label: 'Clinic',
    items: [
      { id: 'patients', title: 'Patients', href: '/patients', icon: UserMultiple02Icon },
      { id: 'schedule', title: 'Schedule', href: '/schedule', icon: CalendarCheckIn01Icon },
    ],
  },
  [UserRole.Patient]: {
    label: 'My care',
    items: [
      { id: 'overview', title: 'Overview', href: '/me', icon: DashboardSquare01Icon, end: true },
      {
        id: 'bookings',
        title: 'My bookings',
        href: '/me/bookings',
        icon: CalendarCheckIn01Icon,
      },
      { id: 'sessions', title: 'My sessions', href: '/me/sessions', icon: Calendar03Icon },
      { id: 'profile', title: 'Profile and doctor', href: '/me/profile', icon: UserAccountIcon },
    ],
  },
};

/** Where each role lands after sign-in. */
export const HOME_BY_ROLE: Record<UserRole, string> = {
  [UserRole.Admin]: '/admin/staff',
  [UserRole.Doctor]: '/patients',
  [UserRole.Patient]: '/me',
};

export function isNavActive(pathname: string, item: Pick<NavItem, 'href' | 'end'>): boolean {
  if (item.end) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
